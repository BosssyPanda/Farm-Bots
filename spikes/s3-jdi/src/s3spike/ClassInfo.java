package s3spike;

import java.io.ByteArrayInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.BitSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Static facts about the player's own class files, parsed from the bytes javac produced in memory.
 * The tracer uses them to skip JDWP reads that cannot change a value: which local slots a source
 * line stores to, and whether a line can write the heap (array stores, putfield, putstatic) or call out.
 */
final class ClassInfo {
    /** One LocalVariableTable entry. */
    record Variable(int slot, int start, int length, String name, String descriptor) {
        boolean visibleAt(int bci) {
            return bci >= start && bci < start + length;
        }
    }

    /** What the bytecodes of one source line (all its ranges) can do. */
    static final class LineFacts {
        final BitSet storedSlots = new BitSet();
        boolean writesHeap;
        boolean callsOrExits;
    }

    /** Per-method facts keyed by line, plus the local-variable table and exception handler starts. */
    static final class MethodInfo {
        final Map<Integer, LineFacts> lines = new HashMap<>();
        final List<Variable> variables = new ArrayList<>();
        final BitSet handlerStarts = new BitSet();

        LineFacts line(int line) {
            LineFacts facts = lines.get(line);
            return facts != null ? facts : UNKNOWN_LINE;
        }
    }

    /** A line we have no facts for is treated as able to do anything. */
    static final LineFacts UNKNOWN_LINE = new LineFacts();

    static {
        UNKNOWN_LINE.storedSlots.set(0, 1 << 16);
        UNKNOWN_LINE.writesHeap = true;
        UNKNOWN_LINE.callsOrExits = true;
    }

    private final Map<String, MethodInfo> methods = new HashMap<>();

    private ClassInfo() {
    }

    /** Null when the method is unknown (the tracer then reads everything). */
    MethodInfo method(String name, String descriptor) {
        return methods.get(name + descriptor);
    }

    static ClassInfo parse(byte[] bytes) throws IOException {
        DataInputStream in = new DataInputStream(new ByteArrayInputStream(bytes));
        if (in.readInt() != 0xCAFEBABE) {
            throw new IOException("not a class file");
        }
        in.readUnsignedShort();
        in.readUnsignedShort();
        int count = in.readUnsignedShort();
        String[] utf8 = new String[count];
        for (int i = 1; i < count; i++) {
            int tag = in.readUnsignedByte();
            switch (tag) {
                case 1:
                    utf8[i] = in.readUTF();
                    break;
                case 3: case 4: case 9: case 10: case 11: case 12: case 17: case 18:
                    in.skipBytes(4);
                    break;
                case 5: case 6:
                    in.skipBytes(8);
                    i++;
                    break;
                case 7: case 8: case 16: case 19: case 20:
                    in.skipBytes(2);
                    break;
                case 15:
                    in.skipBytes(3);
                    break;
                default:
                    throw new IOException("unknown constant tag " + tag);
            }
        }
        in.skipBytes(6);
        in.skipBytes(2 * in.readUnsignedShort());
        int fields = in.readUnsignedShort();
        for (int i = 0; i < fields; i++) {
            in.skipBytes(6);
            skipAttributes(in);
        }
        ClassInfo info = new ClassInfo();
        int methodCount = in.readUnsignedShort();
        for (int i = 0; i < methodCount; i++) {
            in.skipBytes(2);
            String name = utf8[in.readUnsignedShort()];
            String descriptor = utf8[in.readUnsignedShort()];
            int attributes = in.readUnsignedShort();
            for (int a = 0; a < attributes; a++) {
                String attribute = utf8[in.readUnsignedShort()];
                int length = in.readInt();
                if (attribute.equals("Code")) {
                    info.methods.put(name + descriptor, parseCode(in, utf8));
                } else {
                    in.skipBytes(length);
                }
            }
        }
        return info;
    }

    private static void skipAttributes(DataInputStream in) throws IOException {
        int attributes = in.readUnsignedShort();
        for (int a = 0; a < attributes; a++) {
            in.skipBytes(2);
            in.skipBytes(in.readInt());
        }
    }

    private static MethodInfo parseCode(DataInputStream in, String[] utf8) throws IOException {
        MethodInfo method = new MethodInfo();
        in.skipBytes(4);
        byte[] code = new byte[in.readInt()];
        in.readFully(code);
        int handlers = in.readUnsignedShort();
        for (int h = 0; h < handlers; h++) {
            in.skipBytes(4);
            method.handlerStarts.set(in.readUnsignedShort());
            in.skipBytes(2);
        }
        int[] lineStarts = new int[0];
        int[] lineNumbers = new int[0];
        int attributes = in.readUnsignedShort();
        for (int a = 0; a < attributes; a++) {
            String attribute = utf8[in.readUnsignedShort()];
            int length = in.readInt();
            if (attribute.equals("LineNumberTable")) {
                int entries = in.readUnsignedShort();
                lineStarts = new int[entries];
                lineNumbers = new int[entries];
                for (int e = 0; e < entries; e++) {
                    lineStarts[e] = in.readUnsignedShort();
                    lineNumbers[e] = in.readUnsignedShort();
                }
            } else if (attribute.equals("LocalVariableTable")) {
                int entries = in.readUnsignedShort();
                for (int e = 0; e < entries; e++) {
                    int start = in.readUnsignedShort();
                    int span = in.readUnsignedShort();
                    String name = utf8[in.readUnsignedShort()];
                    String descriptor = utf8[in.readUnsignedShort()];
                    method.variables.add(new Variable(in.readUnsignedShort(), start, span, name, descriptor));
                }
            } else {
                in.skipBytes(length);
            }
        }
        analyse(code, lineStarts, lineNumbers, method);
        return method;
    }

    /** Walks every instruction once and charges its effects to the line that owns its bci. */
    private static void analyse(byte[] code, int[] lineStarts, int[] lineNumbers, MethodInfo method) {
        int pc = 0;
        while (pc < code.length) {
            int line = lineAt(pc, lineStarts, lineNumbers);
            LineFacts facts = method.lines.computeIfAbsent(line, l -> new LineFacts());
            int op = code[pc] & 0xff;
            if (op == 0xc4) { // wide
                int widened = code[pc + 1] & 0xff;
                int slot = ((code[pc + 2] & 0xff) << 8) | (code[pc + 3] & 0xff);
                markStore(widened, slot, facts);
                pc += widened == 0x84 ? 6 : 4;
                continue;
            }
            if (op >= 0x36 && op <= 0x3a) {
                markStore(op, code[pc + 1] & 0xff, facts);
            } else if (op >= 0x3b && op <= 0x4e) {
                int kind = (op - 0x3b) / 4; // istore_n, lstore_n, fstore_n, dstore_n, astore_n
                int slot = (op - 0x3b) % 4;
                facts.storedSlots.set(slot);
                if (kind == 1 || kind == 3) {
                    facts.storedSlots.set(slot + 1);
                }
            } else if (op == 0x84) {
                facts.storedSlots.set(code[pc + 1] & 0xff);
            } else if ((op >= 0x4f && op <= 0x56) || op == 0xb3 || op == 0xb5) {
                facts.writesHeap = true;
            } else if (op >= 0xb6 && op <= 0xba) {
                facts.writesHeap = true; // a callee can write any array or field it can reach
                facts.callsOrExits = true;
            } else if ((op >= 0xac && op <= 0xb1) || op == 0xbf) {
                facts.callsOrExits = true;
            }
            pc += length(code, pc);
        }
    }

    private static void markStore(int op, int slot, LineFacts facts) {
        if (op == 0x84 || (op >= 0x36 && op <= 0x3a)) {
            facts.storedSlots.set(slot);
            if (op == 0x37 || op == 0x39) {
                facts.storedSlots.set(slot + 1);
            }
        }
    }

    private static int lineAt(int pc, int[] starts, int[] numbers) {
        int line = -1;
        int best = -1;
        for (int i = 0; i < starts.length; i++) {
            if (starts[i] <= pc && starts[i] > best) {
                best = starts[i];
                line = numbers[i];
            }
        }
        return line;
    }

    private static int length(byte[] code, int pc) {
        int op = code[pc] & 0xff;
        if (op == 0xaa || op == 0xab) {
            int base = (pc + 4) & ~3;
            if (op == 0xaa) {
                int low = readInt(code, base + 4);
                int high = readInt(code, base + 8);
                return base - pc + 12 + 4 * (high - low + 1);
            }
            return base - pc + 8 + 8 * readInt(code, base + 4);
        }
        if (op == 0x10 || op == 0x12 || (op >= 0x15 && op <= 0x19) || (op >= 0x36 && op <= 0x3a) || op == 0xa9 || op == 0xbc) {
            return 2;
        }
        if (op == 0x11 || op == 0x13 || op == 0x14 || op == 0x84 || (op >= 0x99 && op <= 0xa8) || (op >= 0xb2 && op <= 0xb8)
                || op == 0xbb || op == 0xbd || op == 0xc0 || op == 0xc1 || op == 0xc6 || op == 0xc7) {
            return 3;
        }
        if (op == 0xc5) {
            return 4;
        }
        if (op == 0xb9 || op == 0xba || op == 0xc8 || op == 0xc9) {
            return 5;
        }
        return 1;
    }

    private static int readInt(byte[] code, int at) {
        return ((code[at] & 0xff) << 24) | ((code[at + 1] & 0xff) << 16) | ((code[at + 2] & 0xff) << 8) | (code[at + 3] & 0xff);
    }
}
