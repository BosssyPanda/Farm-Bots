package s3spike;

import com.sun.jdi.Bootstrap;
import com.sun.jdi.Method;
import com.sun.jdi.ReferenceType;
import com.sun.jdi.VMDisconnectedException;
import com.sun.jdi.VirtualMachine;
import com.sun.jdi.connect.Connector;
import com.sun.jdi.connect.LaunchingConnector;
import com.sun.jdi.event.BreakpointEvent;
import com.sun.jdi.event.ClassPrepareEvent;
import com.sun.jdi.event.Event;
import com.sun.jdi.event.EventQueue;
import com.sun.jdi.event.EventSet;
import com.sun.jdi.event.StepEvent;
import com.sun.jdi.event.VMDeathEvent;
import com.sun.jdi.event.VMDisconnectEvent;
import com.sun.jdi.event.VMStartEvent;
import com.sun.jdi.request.BreakpointRequest;
import com.sun.jdi.request.ClassPrepareRequest;
import com.sun.jdi.request.EventRequest;
import com.sun.jdi.request.EventRequestManager;
import com.sun.jdi.request.StepRequest;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.charset.CharsetDecoder;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Map;

/**
 * One debug run: launch the debuggee suspended under JDI, stop at the first line of main, then
 * STEP_LINE / STEP_INTO with JDK classes excluded until the VM dies. Player stdout is drained
 * on this thread at every event, so output lands between the right two stops (README, "Output").
 */
final class Session {
    /** Classes the step never stops in. Production adds the engine package (farmbots.*). */
    static final String[] EXCLUDED = {"java.*", "javax.*", "jdk.*", "sun.*", "com.sun.*"};
    private static final long POLL_MS = 20;
    /** Off with -Ds3.disposeAtDeath=false (the A/B baseline: wait for VMDisconnect as before). */
    private static final boolean DISPOSE_AT_DEATH = !"false".equals(System.getProperty("s3.disposeAtDeath"));

    /** Wall-clock marks (System.nanoTime) and outcome of one run. */
    static final class Marks {
        long launchStart;
        long launched;
        long vmStart;
        long firstStop;
        long lastStop;
        long vmDeath;
        long disconnected;
        long outputClosed;
        long exited;
        String endReason = "exit";
        int exitCode = -1;
        long debuggeeCpuMs = -1;
        long waitNanos;
        long stepNanos;
        long resumeNanos;
        long drainNanos;
    }

    private final Path classes;
    private final String mainClass;
    private final String debuggeeOptions;
    private final int suspendPolicy;
    private final int stepCap;
    private final long timeoutNanos;
    private final byte[] buffer = new byte[8192];

    Session(Path classes, String mainClass, String debuggeeOptions, int suspendPolicy, int stepCap, long timeoutMillis) {
        this.classes = classes;
        this.mainClass = mainClass;
        this.debuggeeOptions = debuggeeOptions;
        this.suspendPolicy = suspendPolicy;
        this.stepCap = stepCap;
        this.timeoutNanos = timeoutMillis * 1_000_000L;
    }

    Marks run(Tracer tracer) throws Exception {
        Marks marks = new Marks();
        LaunchingConnector connector = Bootstrap.virtualMachineManager().defaultConnector();
        Map<String, Connector.Argument> arguments = connector.defaultArguments();
        arguments.get("main").setValue(mainClass);
        arguments.get("options").setValue("-cp " + classes + " " + debuggeeOptions);
        arguments.get("suspend").setValue("true");
        marks.launchStart = System.nanoTime();
        VirtualMachine vm = connector.launch(arguments);
        marks.launched = System.nanoTime();
        Process process = vm.process();
        process.getOutputStream().close();
        Capture out = new Capture(process.getInputStream(), false);
        Capture err = new Capture(process.getErrorStream(), true);
        EventRequestManager requests = vm.eventRequestManager();
        ClassPrepareRequest prepare = requests.createClassPrepareRequest();
        prepare.addClassFilter(mainClass);
        prepare.setSuspendPolicy(EventRequest.SUSPEND_EVENT_THREAD);
        prepare.enable();
        EventQueue queue = vm.eventQueue();
        BreakpointRequest entry = null;
        long deadline = marks.launched + timeoutNanos;
        boolean connected = true;
        try {
            while (connected) {
                long waitStart = System.nanoTime();
                EventSet set = queue.remove(POLL_MS);
                long drainStart = System.nanoTime();
                marks.waitNanos += drainStart - waitStart;
                out.drain(tracer);
                err.drain(tracer);
                marks.drainNanos += System.nanoTime() - drainStart;
                if (set == null) {
                    if (System.nanoTime() > deadline && marks.vmDeath == 0) {
                        marks.endReason = "timeout";
                        vm.exit(1);
                    }
                    continue;
                }
                boolean resume = true;
                for (Event event : set) {
                    if (event instanceof VMStartEvent) {
                        marks.vmStart = System.nanoTime();
                    } else if (event instanceof ClassPrepareEvent) {
                        ReferenceType type = ((ClassPrepareEvent) event).referenceType();
                        Method main = type.methodsByName("main", "([Ljava/lang/String;)V").get(0);
                        entry = requests.createBreakpointRequest(main.location());
                        entry.setSuspendPolicy(suspendPolicy);
                        entry.enable();
                        requests.deleteEventRequest(prepare);
                    } else if (event instanceof BreakpointEvent) {
                        BreakpointEvent stop = (BreakpointEvent) event;
                        requests.deleteEventRequest(entry);
                        marks.firstStop = System.nanoTime();
                        tracer.step(stop.thread(), stop.location());
                        StepRequest step = requests.createStepRequest(stop.thread(), StepRequest.STEP_LINE, StepRequest.STEP_INTO);
                        for (String pattern : EXCLUDED) {
                            step.addClassExclusionFilter(pattern);
                        }
                        step.setSuspendPolicy(suspendPolicy);
                        step.enable();
                    } else if (event instanceof StepEvent) {
                        if (tracer.steps() >= stepCap) {
                            marks.endReason = "cap";
                            vm.exit(1);
                            resume = false;
                            break;
                        }
                        StepEvent stop = (StepEvent) event;
                        long stepStart = System.nanoTime();
                        tracer.step(stop.thread(), stop.location());
                        marks.lastStop = System.nanoTime();
                        marks.stepNanos += marks.lastStop - stepStart;
                    } else if (event instanceof VMDeathEvent) {
                        marks.vmDeath = System.nanoTime();
                        marks.debuggeeCpuMs = cpuMillis(process);
                        if (DISPOSE_AT_DEATH) {
                            // Every stop is recorded. HotSpot's exit waits up to 300 ms for threads still in native
                            // code, and the JDWP agent's socket reader is one until a packet or EOF wakes it; Dispose
                            // wakes it. On a daemon thread, so a reply that never comes cannot hold the run.
                            Thread closer = new Thread(() -> disposeQuietly(vm), "s3-dispose");
                            closer.setDaemon(true);
                            closer.start();
                            marks.disconnected = System.nanoTime();
                            connected = false;
                        }
                    } else if (event instanceof VMDisconnectEvent) {
                        marks.disconnected = System.nanoTime();
                        connected = false;
                    }
                }
                if (connected && resume) {
                    long resumeStart = System.nanoTime();
                    set.resume();
                    marks.resumeNanos += System.nanoTime() - resumeStart;
                }
            }
        } catch (VMDisconnectedException gone) {
            marks.disconnected = System.nanoTime();
        }
        out.drainToEnd(tracer);
        err.drainToEnd(tracer);
        marks.outputClosed = System.nanoTime();
        marks.exitCode = process.waitFor();
        marks.exited = System.nanoTime();
        return marks;
    }

    private static void disposeQuietly(VirtualMachine vm) {
        try {
            vm.dispose();
        } catch (VMDisconnectedException gone) {
            // The debuggee finished exiting first; nothing left to close.
        }
    }

    private static long cpuMillis(Process process) {
        return process.toHandle().info().totalCpuDuration().map(d -> d.toMillis()).orElse(-1L);
    }

    /** Incremental UTF-8 decoding of one debuggee stream; a character split across reads is kept for the next read. */
    private final class Capture {
        private final InputStream in;
        private final boolean stderr;
        private final CharsetDecoder decoder = StandardCharsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPLACE).onUnmappableCharacter(CodingErrorAction.REPLACE);
        private ByteBuffer pending = ByteBuffer.allocate(0);

        Capture(InputStream in, boolean stderr) {
            this.in = in;
            this.stderr = stderr;
        }

        void drain(Tracer tracer) throws IOException {
            int available = in.available();
            while (available > 0) {
                int read = in.read(buffer, 0, Math.min(available, buffer.length));
                if (read <= 0) {
                    return;
                }
                decode(tracer, read, false);
                available = in.available();
            }
        }

        void drainToEnd(Tracer tracer) throws IOException {
            int read;
            while ((read = in.read(buffer)) > 0) {
                decode(tracer, read, false);
            }
            decode(tracer, 0, true);
        }

        private void decode(Tracer tracer, int read, boolean endOfInput) {
            ByteBuffer bytes = ByteBuffer.allocate(pending.remaining() + read);
            bytes.put(pending).put(buffer, 0, read).flip();
            CharBuffer chars = CharBuffer.allocate(bytes.remaining() + 1);
            decoder.decode(bytes, chars, endOfInput);
            if (endOfInput) {
                decoder.flush(chars);
            }
            pending = bytes.slice();
            chars.flip();
            if (chars.hasRemaining()) {
                tracer.output(stderr, chars.toString());
            }
        }
    }
}
