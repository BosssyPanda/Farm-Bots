package farmbots.verify;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Points a compiled player class at the file shims (docs/content/files.md, point 3). javac compiles the player's code
 * against the real java.io and java.util types, so every message and position is the player's own. After the Gate
 * passed, this gives each place where the class file names one of those types ({@link #SHIMS}: a class entry, a name
 * and type entry, a method type, a field's or method's descriptor) the name of its farmbots/files twin.
 *
 * <p>It only appends: the new names go at the end of the constant pool as new text entries, and the few entries and
 * descriptor slots that name a type are pointed at them. Every old index keeps its meaning, the code and the other
 * attributes are copied as they were, so the verifier's frames still match, and a string literal that happens to spell
 * "java/io/File" is never touched.
 *
 * <p>Then it audits the type positions: none may still name a type of java.io, java.nio, java.net, java.util.Scanner
 * or java.util.InputMismatchException, except java/io/PrintStream (System.out) and the marker interfaces Serializable,
 * Closeable and Flushable that javac names for a ?: of two types. The Gate lets no such program through,
 * so a failure here is an engine defect: IllegalStateException, never a quiet run.
 */
public final class ClassRemapper {
    /** The real type in internal form, and the shim that stands in for it. */
    static final Map<String, String> SHIMS = shims();
    private static final String SHIM_PACKAGE = "farmbots/files/";
    // Marker interfaces javac writes where two ?: sides differ in type (Serializable for "a" : 1; Closeable and Flushable
    // for a reader against a writer). They declare no I/O: the Gate allows a program no name of them.
    private static final Set<String> KEPT = Set.of("java/io/PrintStream", "java/io/Serializable", "java/io/Closeable", "java/io/Flushable");
    private static final List<String> FORBIDDEN = List.of("java/io/", "java/nio/", "java/net/", "java/util/Scanner", "java/util/InputMismatchException");
    private static final int MAX_POOL = 0xFFFF;

    private static final int UTF8 = 1;
    private static final int INTEGER = 3;
    private static final int FLOAT = 4;
    private static final int LONG = 5;
    private static final int DOUBLE = 6;
    private static final int CLASS = 7;
    private static final int STRING = 8;
    private static final int FIELDREF = 9;
    private static final int METHODREF = 10;
    private static final int INTERFACE_METHODREF = 11;
    private static final int NAME_AND_TYPE = 12;
    private static final int METHOD_HANDLE = 15;
    private static final int METHOD_TYPE = 16;
    private static final int DYNAMIC = 17;
    private static final int INVOKE_DYNAMIC = 18;
    private static final int MODULE = 19;
    private static final int PACKAGE = 20;

    private ClassRemapper() {
    }

    private static Map<String, String> shims() {
        Map<String, String> map = new LinkedHashMap<>();
        for (String name : List.of("File", "FileReader", "FileWriter", "BufferedReader", "BufferedWriter", "Reader", "Writer", "IOException",
                "FileNotFoundException")) {
            map.put("java/io/" + name, SHIM_PACKAGE + name);
        }
        map.put("java/util/Scanner", SHIM_PACKAGE + "Scanner");
        map.put("java/util/InputMismatchException", SHIM_PACKAGE + "InputMismatchException");
        return Map.copyOf(map);
    }

    /** The internal names of the real types that have shims, for tests and the Gate's allowlist check. */
    public static Set<String> shimmed() {
        return SHIMS.keySet();
    }

    /** The shim's binary name (farmbots.files.File) for a real type's name (java.io.File), or null when it has none. */
    public static String shimFor(String realBinaryName) {
        String shim = SHIMS.get(realBinaryName.replace('.', '/'));
        return shim == null ? null : shim.replace('/', '.');
    }

    /** Each class of the program remapped and audited. A class that names none of these types is returned as it was, unread. */
    public static Map<String, byte[]> remap(Map<String, byte[]> classes) {
        Map<String, byte[]> out = new LinkedHashMap<>();
        for (Map.Entry<String, byte[]> entry : classes.entrySet()) {
            out.put(entry.getKey(), mentionsFiles(entry.getValue()) ? remap(entry.getKey(), entry.getValue()) : entry.getValue());
        }
        return out;
    }

    /** A quick scan, so programs that use none of the types pay nothing. */
    static boolean mentionsFiles(byte[] classFile) {
        String text = new String(classFile, StandardCharsets.ISO_8859_1);
        return text.contains("java/io/") || text.contains("java/nio/") || text.contains("java/net/") || text.contains("java/util/Scanner")
                || text.contains("java/util/InputMismatch");
    }

    /** The class file with each file type named by its shim; IllegalStateException when a type position still names a forbidden type. */
    static byte[] remap(String className, byte[] bytes) {
        return new Rewrite(className, bytes).run();
    }

    /** "Ljava/io/File;" or "(Ljava/io/File;I)V" with each shimmed class name replaced; the same text when none is named. */
    static String mapDescriptor(String descriptor) {
        StringBuilder out = new StringBuilder();
        int i = 0;
        while (i < descriptor.length()) {
            char c = descriptor.charAt(i);
            if (c == 'L') {
                int end = descriptor.indexOf(';', i);
                if (end < 0) {
                    return descriptor;
                }
                String name = descriptor.substring(i + 1, end);
                out.append('L').append(SHIMS.getOrDefault(name, name)).append(';');
                i = end + 1;
            } else {
                out.append(c);
                i++;
            }
        }
        return out.toString();
    }

    /** A class entry's text: an internal name ("java/io/File") or an array type's descriptor ("[Ljava/io/File;"), mapped. */
    static String mapClassName(String name) {
        return name.startsWith("[") ? mapDescriptor(name) : SHIMS.getOrDefault(name, name);
    }

    /** The class names a class entry or a descriptor mentions. */
    static List<String> namesIn(String text, boolean className) {
        List<String> names = new ArrayList<>();
        if (className && !text.startsWith("[")) {
            names.add(text);
            return names;
        }
        int i = 0;
        while ((i = text.indexOf('L', i)) >= 0) {
            int end = text.indexOf(';', i);
            if (end < 0) {
                break;
            }
            names.add(text.substring(i + 1, end));
            i = end + 1;
        }
        return names;
    }

    private static boolean forbidden(String name) {
        if (KEPT.contains(name) || name.startsWith(SHIM_PACKAGE)) {
            return false;
        }
        for (String prefix : FORBIDDEN) {
            if (name.startsWith(prefix)) {
                return true;
            }
        }
        return false;
    }

    /** One class file being rewritten. */
    private static final class Rewrite {
        private final String className;
        private final byte[] bytes;
        private final ByteBuffer in;
        private int count;
        private int[] tag;
        private int[] a;
        private int[] b;
        private int[] start;
        private int[] end;
        private String[] text;
        private int poolEnd;
        private final List<String> appended = new ArrayList<>();
        private final Map<Integer, Integer> remapped = new HashMap<>();

        Rewrite(String className, byte[] bytes) {
            this.className = className;
            this.bytes = bytes;
            this.in = ByteBuffer.wrap(bytes);
        }

        byte[] run() {
            if (in.getInt() != 0xCAFEBABE) {
                throw new IllegalStateException(className + " is not a class file");
            }
            in.position(8);
            readPool();
            // The members' descriptor slots sit in the class's tail, after the pool, this class, super class and interfaces.
            List<Integer> descriptorSlots = new ArrayList<>();
            in.position(poolEnd + 6);
            int interfaces = in.getShort() & 0xFFFF;
            in.position(in.position() + 2 * interfaces);
            for (int kind = 0; kind < 2; kind++) {
                int members = in.getShort() & 0xFFFF;
                for (int m = 0; m < members; m++) {
                    in.position(in.position() + 4);
                    descriptorSlots.add(in.position());
                    in.getShort();
                    int attributes = in.getShort() & 0xFFFF;
                    for (int i = 0; i < attributes; i++) {
                        in.position(in.position() + 2);
                        int length = in.getInt();
                        in.position(in.position() + length);
                    }
                }
            }
            // The type positions: where a class name or a descriptor is read as a type.
            int[] classTarget = new int[count];
            int[] natTarget = new int[count];
            int[] typeTarget = new int[count];
            for (int i = 1; i < count; i++) {
                switch (tag[i]) {
                    case CLASS:
                        classTarget[i] = pointAt(a[i], true);
                        break;
                    case NAME_AND_TYPE:
                        natTarget[i] = pointAt(b[i], false);
                        break;
                    case METHOD_TYPE:
                        typeTarget[i] = pointAt(a[i], false);
                        break;
                    default:
                        break;
                }
            }
            byte[] tail = new byte[bytes.length - poolEnd];
            System.arraycopy(bytes, poolEnd, tail, 0, tail.length);
            int[] slotTargets = new int[descriptorSlots.size()];
            for (int s = 0; s < slotTargets.length; s++) {
                int at = descriptorSlots.get(s) - poolEnd;
                slotTargets[s] = pointAt(((tail[at] & 0xFF) << 8) | (tail[at + 1] & 0xFF), false);
                tail[at] = (byte) (slotTargets[s] >> 8);
                tail[at + 1] = (byte) slotTargets[s];
            }
            if (count + appended.size() > MAX_POOL) {
                throw new IllegalStateException(className + " has too many constants to remap");
            }
            ByteBuffer out = ByteBuffer.allocate(bytes.length + 64 + appended.size() * 64);
            out.put(bytes, 0, 8);
            out.putShort((short) (count + appended.size()));
            for (int i = 1; i < count; i++) {
                int target = tag[i] == CLASS ? classTarget[i] : tag[i] == NAME_AND_TYPE ? natTarget[i] : tag[i] == METHOD_TYPE ? typeTarget[i] : 0;
                if (target == 0) {
                    out.put(bytes, start[i], end[i] - start[i]);
                } else if (tag[i] == NAME_AND_TYPE) {
                    out.put((byte) NAME_AND_TYPE).putShort((short) a[i]).putShort((short) target);
                } else {
                    out.put((byte) tag[i]).putShort((short) target);
                }
                if (tag[i] == LONG || tag[i] == DOUBLE) {
                    i++;
                }
            }
            for (String added : appended) {
                byte[] raw = added.getBytes(StandardCharsets.ISO_8859_1);
                out.put((byte) UTF8).putShort((short) raw.length).put(raw);
            }
            out.put(tail);
            byte[] result = new byte[out.position()];
            out.flip();
            out.get(result);
            audit(classTarget, natTarget, typeTarget, slotTargets);
            return result;
        }

        /** The text entry a type position should point at: its own when it names no shimmed type, else a new one (made once). */
        private int pointAt(int utf8, boolean className) {
            String old = text[utf8];
            String mapped = className ? mapClassName(old) : mapDescriptor(old);
            if (mapped.equals(old)) {
                return utf8;
            }
            return remapped.computeIfAbsent(utf8 * 2 + (className ? 1 : 0), key -> {
                appended.add(mapped);
                return count + appended.size() - 1;
            });
        }

        private String textOf(int index) {
            return index < count ? text[index] : appended.get(index - count);
        }

        private void audit(int[] classTarget, int[] natTarget, int[] typeTarget, int[] slotTargets) {
            for (int i = 1; i < count; i++) {
                if (tag[i] == CLASS) {
                    check(textOf(classTarget[i] == 0 ? a[i] : classTarget[i]), true);
                } else if (tag[i] == NAME_AND_TYPE) {
                    check(textOf(natTarget[i] == 0 ? b[i] : natTarget[i]), false);
                } else if (tag[i] == METHOD_TYPE) {
                    check(textOf(typeTarget[i] == 0 ? a[i] : typeTarget[i]), false);
                }
            }
            for (int target : slotTargets) {
                check(textOf(target), false);
            }
        }

        private void check(String text, boolean className) {
            for (String name : namesIn(text, className)) {
                if (forbidden(name)) {
                    throw new IllegalStateException(this.className + " still names " + name + " after the file types were remapped");
                }
            }
        }

        private void readPool() {
            count = in.getShort() & 0xFFFF;
            tag = new int[count];
            a = new int[count];
            b = new int[count];
            start = new int[count];
            end = new int[count];
            text = new String[count];
            for (int i = 1; i < count; i++) {
                start[i] = in.position();
                tag[i] = in.get() & 0xFF;
                switch (tag[i]) {
                    case UTF8: {
                        int length = in.getShort() & 0xFFFF;
                        byte[] raw = new byte[length];
                        in.get(raw);
                        text[i] = new String(raw, StandardCharsets.ISO_8859_1);
                        break;
                    }
                    case INTEGER:
                    case FLOAT:
                        in.position(in.position() + 4);
                        break;
                    case LONG:
                    case DOUBLE:
                        in.position(in.position() + 8);
                        end[i] = in.position();
                        i++;
                        continue;
                    case CLASS:
                    case STRING:
                    case METHOD_TYPE:
                    case MODULE:
                    case PACKAGE:
                        a[i] = in.getShort() & 0xFFFF;
                        break;
                    case FIELDREF:
                    case METHODREF:
                    case INTERFACE_METHODREF:
                    case NAME_AND_TYPE:
                    case DYNAMIC:
                    case INVOKE_DYNAMIC:
                        a[i] = in.getShort() & 0xFFFF;
                        b[i] = in.getShort() & 0xFFFF;
                        break;
                    case METHOD_HANDLE:
                        a[i] = in.get() & 0xFF;
                        b[i] = in.getShort() & 0xFFFF;
                        break;
                    default:
                        throw new IllegalStateException(className + " has an unknown constant-pool entry " + tag[i]);
                }
                end[i] = in.position();
            }
            poolEnd = in.position();
        }
    }
}
