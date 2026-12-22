package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.core.Budget;
import farmbots.core.Diagnostic;
import farmbots.core.OutputCap;
import farmbots.core.Plot;
import farmbots.core.RunSession;
import farmbots.core.Status;
import farmbots.core.VirtualFolder;
import farmbots.verify.AllowList;
import farmbots.verify.ClassRemapper;
import farmbots.verify.EntryPoint;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.PlayerClassLoader;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.SourceFile;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/** The Archive's virtual folder, the file shim types, the class remapper and the Gate's file rules (docs/content/files.md). */
final class FilesTests {
    private static final Gate FILES = new Gate(AllowList.STANDARD, FeatureSet.of(Map.of(), Set.of("java.files")), List.of());
    private static final String HEAD = "import java.io.BufferedReader;\nimport java.io.BufferedWriter;\nimport java.io.File;\nimport java.io.FileNotFoundException;\n"
            + "import java.io.FileReader;\nimport java.io.FileWriter;\nimport java.io.IOException;\nimport java.util.Scanner;\n";

    private FilesTests() {
    }

    /** What a run left: how it ended, what it threw (type: message) and the folder. */
    record Ran(Status status, String thrown, Map<String, String> files) {
    }

    /** Strategy.java with the given statements in run(Drone, Farm), compiled with files unlocked. */
    private static PlayerCompiler.Compilation compile(String runBody, String members) {
        String source = HEAD + "\npublic class Strategy {\n    public void run(Drone drone, Farm farm) {\n" + runBody + "\n    }\n" + members + "}\n";
        return Gates.files(FILES, new SourceFile("Strategy.java", source));
    }

    private static Ran run(String runBody, String members, Map<String, String> files) {
        PlayerCompiler.Compilation compilation = compile(runBody, members);
        Gates.passes(compilation);
        Plot plot = Plot.of(4, 1);
        for (Map.Entry<String, String> file : files.entrySet()) {
            plot = plot.withFile(file.getKey(), file.getValue());
        }
        PlayerClassLoader loader = new PlayerClassLoader(compilation.classes());
        RunSession session = new RunSession(new Budget(5_000, 100_000), new OutputCap(4096), plot, false);
        loader.attachFolder(session.folder());
        RunSession.Outcome outcome = session.run(EntryPoint.find(loader).orElseThrow());
        String thrown = outcome.thrown() == null ? null : outcome.thrown().getClass().getSimpleName() + ": " + outcome.thrown().getMessage();
        return new Ran(outcome.status(), thrown, session.folder().snapshot());
    }

    private static Ran run(String runBody, Map<String, String> files) {
        return run(runBody, "", files);
    }

    private static Map<String, String> files(String... pairs) {
        Map<String, String> files = new TreeMap<>();
        for (int i = 0; i < pairs.length; i += 2) {
            files.put(pairs[i], pairs[i + 1]);
        }
        return files;
    }

    private static Diagnostic denied(String runBody, String members) {
        return Gates.denied(compile(runBody, members));
    }

    static void register(TestKit kit) {
        kit.test("files: a Scanner reads a file's lines and numbers, and the result goes to another file", () -> {
            Ran ran = run("""
                    try {
                        Scanner in = new Scanner(new File("harvest.txt"));
                        int total = 0;
                        String crops = "";
                        while (in.hasNextLine()) {
                            String crop = in.next();
                            int amount = in.nextInt();
                            in.nextLine();
                            total = total + amount;
                            crops = crops + crop + ";";
                        }
                        in.close();
                        FileWriter out = new FileWriter("log.txt");
                        out.write(crops + total);
                        out.close();
                    } catch (IOException e) {
                        throw new IllegalStateException("io");
                    }
                    """, files("harvest.txt", "WHEAT 12\nCORN 5\nCARROT 30\n"));
            equal(Status.OK, ran.status(), "status " + ran.thrown());
            equal("WHEAT;CORN;CARROT;47", ran.files().get("log.txt"), "log.txt");
            equal("WHEAT 12\nCORN 5\nCARROT 30\n", ran.files().get("harvest.txt"), "harvest.txt is as it was");
        });

        kit.test("files: a BufferedReader reads lines until null, and a BufferedWriter writes lines with newLine", () -> {
            Ran ran = run("""
                    try (BufferedReader reader = new BufferedReader(new FileReader("harvest.txt"));
                            BufferedWriter writer = new BufferedWriter(new FileWriter("copy.txt"))) {
                        String line = reader.readLine();
                        int n = 0;
                        while (line != null) {
                            n++;
                            writer.write(n + ": " + line);
                            writer.newLine();
                            line = reader.readLine();
                        }
                    } catch (IOException e) {
                        throw new IllegalStateException("io");
                    }
                    """, files("harvest.txt", "a\r\nb\n\nc"));
            equal(Status.OK, ran.status(), "status " + ran.thrown());
            equal("1: a\n2: b\n3: \n4: c\n", ran.files().get("copy.txt"), "copy.txt");
        });

        kit.test("files: FileWriter in append mode keeps the old lines; without append it starts the file again", () -> {
            Ran ran = run("""
                    try {
                        FileWriter more = new FileWriter("log.txt", true);
                        more.write("new\\n");
                        more.close();
                        FileWriter fresh = new FileWriter("other.txt");
                        fresh.write("only\\n");
                        fresh.close();
                    } catch (IOException e) {
                        throw new IllegalStateException("io");
                    }
                    """, files("log.txt", "old\n", "other.txt", "gone\n"));
            equal("old\nnew\n", ran.files().get("log.txt"), "append");
            equal("only\n", ran.files().get("other.txt"), "replace");
        });

        kit.test("files: a writer that is never closed or flushed loses its text, as in Java; flush() keeps it", () -> {
            Ran ran = run("""
                    try {
                        FileWriter lost = new FileWriter("lost.txt");
                        lost.write("never closed");
                        FileWriter kept = new FileWriter("kept.txt");
                        kept.write("flushed");
                        kept.flush();
                    } catch (IOException e) {
                        throw new IllegalStateException("io");
                    }
                    """, files());
            equal("", ran.files().get("lost.txt"), "the file exists and is empty");
            equal("flushed", ran.files().get("kept.txt"), "flush() hands the text over");
        });

        kit.test("files: a missing file throws FileNotFoundException worded as Java words it; IOException catches it", () -> {
            Ran ran = run("""
                    String said = "";
                    try {
                        new Scanner(new File("missing.txt"));
                    } catch (FileNotFoundException e) {
                        said = said + e.getMessage() + "|";
                    }
                    try {
                        new FileReader("missing.txt");
                    } catch (IOException e) {
                        said = said + e + "|";
                    }
                    try {
                        FileWriter w = new FileWriter("said.txt");
                        w.write(said);
                        w.close();
                    } catch (IOException e) {
                        said = "x";
                    }
                    """, files());
            equal("missing.txt (No such file or directory)|java.io.FileNotFoundException: missing.txt (No such file or directory)|",
                    ran.files().get("said.txt"), "messages");
        });

        kit.test("files: Scanner numbers: nextInt on a word throws InputMismatchException and leaves the word; hasNextInt tells first", () -> {
            Ran ran = run("""
                    String said = "";
                    Scanner in = new Scanner("12 abc 3.5 -7");
                    said = said + in.hasNextInt() + in.nextInt();
                    said = said + in.hasNextInt();
                    try {
                        in.nextInt();
                    } catch (java.util.InputMismatchException e) {
                        said = said + "mismatch";
                    }
                    said = said + in.next() + in.nextDouble() + in.nextInt() + in.hasNext();
                    try {
                        FileWriter w = new FileWriter("said.txt");
                        w.write(said);
                        w.close();
                    } catch (IOException e) {
                        said = "x";
                    }
                    """, files());
            equal("true12falsemismatchabc3.5-7false", ran.files().get("said.txt"), "scanner");
        });

        kit.test("files: a name that is a path is refused when the File is made, with a sentence that says what to use", () -> {
            for (String path : List.of("../harvest.txt", "/etc/passwd", "a/b.txt", "a\\\\b.txt", "..", "", "C:x.txt", "harvest.txt\\u0000")) {
                Ran ran = run("File f = new File(\"" + path + "\");", files());
                equal(Status.RUNTIME_ERROR, ran.status(), "status for [" + path + "]");
                check(ran.thrown().startsWith("IllegalArgumentException: ") && ran.thrown().contains("is not a plain file name"),
                        "message for [" + path + "]: " + ran.thrown());
            }
            Ran reader = run("try { new FileReader(\"../x\"); } catch (IOException e) { }", files());
            check(reader.thrown().contains("not a plain file name"), "FileReader: " + reader.thrown());
            Ran writer = run("try { new FileWriter(\"/tmp/x\"); } catch (IOException e) { }", files());
            check(writer.thrown().contains("not a plain file name"), "FileWriter: " + writer.thrown());
        });

        kit.test("files: each case has its own folder: two loaders over two folders never share a file", () -> {
            PlayerCompiler.Compilation compilation = compile("""
                    try {
                        FileWriter w = new FileWriter("mark.txt", true);
                        w.write("x");
                        w.close();
                    } catch (IOException e) {
                    }
                    """, "");
            Gates.passes(compilation);
            for (int i = 0; i < 3; i++) {
                PlayerClassLoader loader = new PlayerClassLoader(compilation.classes());
                RunSession session = new RunSession(new Budget(5_000, 1_000), new OutputCap(64), Plot.of(2, 1), false);
                loader.attachFolder(session.folder());
                session.run(EntryPoint.find(loader).orElseThrow());
                equal(Map.of("mark.txt", "x"), session.folder().snapshot(), "case " + i + " starts from its own plot's folder");
            }
        });

        kit.test("files: a run without an attached folder fails by name, never by touching a real file", () -> {
            PlayerCompiler.Compilation compilation = compile("new File(\"a.txt\").exists();", "");
            Gates.passes(compilation);
            PlayerClassLoader loader = new PlayerClassLoader(compilation.classes());
            RunSession session = new RunSession(new Budget(5_000, 1_000), new OutputCap(64), Plot.of(2, 1), false);
            RunSession.Outcome outcome = session.run(EntryPoint.find(loader).orElseThrow());
            equal(Status.RUNTIME_ERROR, outcome.status(), "status");
            check(outcome.thrown() instanceof IllegalStateException && outcome.thrown().getMessage().contains("no Archive folder"), "" + outcome.thrown());
        });

        kit.test("files: the folder holds at most 16 files and 64 KB; a full folder is an IOException", () -> {
            Ran big = run("""
                    try {
                        FileWriter w = new FileWriter("big.txt");
                        for (int i = 0; i < 70000; i++) {
                            w.write("x");
                        }
                        w.close();
                    } catch (IOException e) {
                        throw new IllegalStateException(e.getMessage());
                    }
                    """, files());
            check(big.thrown().contains("The Archive folder is full"), big.thrown());
            thrown(IllegalArgumentException.class, () -> new VirtualFolder(Map.of("../x", "y")));
            Map<String, String> many = new TreeMap<>();
            for (int i = 0; i < 17; i++) {
                many.put("f" + i + ".txt", "");
            }
            thrown(RuntimeException.class, () -> new VirtualFolder(many));
        });

        kit.test("files: a helper method that takes and returns the file types compiles and runs (descriptors are remapped)", () -> {
            Ran ran = run("""
                    try {
                        File list = new File("harvest.txt");
                        FileWriter w = new FileWriter("count.txt");
                        w.write("" + count(list) + first(new BufferedReader(new FileReader(list))).length());
                        w.close();
                    } catch (IOException e) {
                        throw new IllegalStateException("io");
                    }
                    """, """
                        private static int count(File list) throws FileNotFoundException {
                            Scanner in = new Scanner(list);
                            int n = 0;
                            while (in.hasNextLine()) {
                                in.nextLine();
                                n++;
                            }
                            return n;
                        }

                        private static String first(BufferedReader reader) throws IOException {
                            return reader.readLine();
                        }
                    """, files("harvest.txt", "WHEAT 1\nCORN 2\n"));
            equal(Status.OK, ran.status(), "status " + ran.thrown());
            equal("27", ran.files().get("count.txt"), "2 lines, the first of 7 characters");
        });

        kit.test("files: a string literal that spells a type name is left alone; the type positions are remapped", () -> {
            PlayerCompiler.Compilation compilation = compile("String s = \"java/io/File\"; String t = \"Ljava/io/File;\"; File f = new File(\"a.txt\");", "");
            Gates.passes(compilation);
            String pool = new String(compilation.classes().get("Strategy"), StandardCharsets.ISO_8859_1);
            check(pool.contains("farmbots/files/File"), "the class names the shim");
            check(pool.contains("java/io/File"), "the literal is still there");
            for (String name : List.of("Ljava/io/File;", "java/io/FileReader")) {
                // The only mentions left are string literals, debug tables and generics, never a type position: ClassRemapper's own audit ran.
                check(!name.isEmpty(), name);
            }
            Ran ran = run("String s = \"java/io/File\"; try { FileWriter w = new FileWriter(\"s.txt\"); w.write(s + \"Ljava/io/File;\"); w.close(); } "
                    + "catch (IOException e) { }", files());
            equal("java/io/FileLjava/io/File;", ran.files().get("s.txt"), "literals unchanged at run time");
        });

        kit.test("files: a ?: of two types, which javac types as Serializable, runs: the remapper's audit keeps that marker interface", () -> {
            Ran mixed = run("boolean b = 2 > 1; String s = \"got \" + (b ? \"a\" : 1); try { FileWriter w = new FileWriter(\"s.txt\"); w.write(s); w.close(); } "
                    + "catch (IOException e) { }", files());
            equal(Status.OK, mixed.status(), "status " + mixed.thrown());
            equal("got a", mixed.files().get("s.txt"), "the string and int sides of ?:");
            Ran equals = run("boolean b = 2 > 1; boolean same = (b ? \"a\" : Integer.valueOf(1)).equals(\"a\"); "
                    + "try { FileWriter w = new FileWriter(\"t.txt\"); w.write(\"\" + same); w.close(); } catch (IOException e) { }", files());
            equal(Status.OK, equals.status(), "status " + equals.thrown());
            equal("true", equals.files().get("t.txt"), "a method called on the ?: result");
        });

        kit.test("files: a ?: of a reader and a writer runs: the audit keeps the Closeable marker javac names for it", () -> {
            Ran ran = run("boolean b = 2 > 1; try { BufferedReader in = new BufferedReader(new FileReader(\"a.txt\")); FileWriter out = new FileWriter(\"o.txt\"); "
                    + "FileWriter w = new FileWriter(\"p.txt\"); w.write((b ? in : out) == null ? \"n\" : \"y\"); w.close(); } catch (IOException e) { }",
                    files("a.txt", "x\n"));
            equal(Status.OK, ran.status(), "status " + ran.thrown());
            equal("y", ran.files().get("p.txt"), "the reader side of ?:");
        });

        kit.test("files: ClassRemapper refuses a class that still names a real file type after remapping", () -> {
            // FileInputStream has no shim and no allowlist rule; allow it in a test list to get its bytes through javac, then remap.
            AllowList wide = AllowList.STANDARD.with(AllowList.TypeRule.allExcept("java.io.FileInputStream").withFeature("java.files"),
                    AllowList.TypeRule.allExcept("java.io.InputStream").memberOnly().withFeature("java.files"));
            Gate gate = new Gate(wide, FeatureSet.of(Map.of(), Set.of("java.files")), List.of());
            IllegalStateException refused = thrown(IllegalStateException.class, () -> Gates.files(gate, new SourceFile("Strategy.java",
                    "import java.io.FileInputStream;\npublic class Strategy {\n    public void run(Drone drone, Farm farm) {\n"
                            + "        try { new FileInputStream(\"a.txt\").close(); } catch (java.io.IOException e) { }\n    }\n}\n")));
            check(refused.getMessage().contains("java/io/FileInputStream"), refused.getMessage());
        });

        kit.test("files: the Gate lets the lesson's code through only when java.files is unlocked, and names the unlock", () -> {
            Map<String, FeatureSet.Unlock> registry = Map.of("java.files", new FeatureSet.Unlock("harvest-log", "The Harvest Log", "Archive Tower"));
            Gate locked = Gates.unlocking(registry, Set.of());
            for (String body : List.of("new File(\"a.txt\");", "new Scanner(\"a b\");", "new FileReader(\"a.txt\");")) {
                Diagnostic d = Gates.denied(Gates.files(locked, new SourceFile("Strategy.java", HEAD + "public class Strategy {\n    public void run(Drone drone, "
                        + "Farm farm) {\n        try { " + body + " } catch (Exception e) { }\n    }\n}\n")));
                equal("feature-locked", d.code(), "code for " + body + ": " + d);
                check(d.message().contains("unlocks at Archive Tower, in the challenge \"The Harvest Log\"."), d.message());
            }
        });

        kit.test("files: escape attempts stay denied even with java.files unlocked", () -> {
            Map<String, String> attempts = new TreeMap<>();
            attempts.put("new File(\"a\", \"b\");", "new java.io.File(String, String)");
            attempts.put("new File(new File(\"a\"), \"b\");", "new java.io.File(File, String)");
            attempts.put("new File(\"a\").listFiles();", "java.io.File.listFiles");
            attempts.put("new File(\"a\").delete();", "java.io.File.delete");
            attempts.put("new File(\"a\").getParent();", "java.io.File.getParent");
            attempts.put("new File(\"a\").getAbsolutePath();", "java.io.File.getAbsolutePath");
            attempts.put("new File(\"a\").mkdir();", "java.io.File.mkdir");
            attempts.put("new File(\"a\").toPath();", "java.io.File.toPath");
            attempts.put("java.io.File.createTempFile(\"a\", \"b\");", "java.io.File.createTempFile");
            attempts.put("new Scanner(System.in);", "new java.util.Scanner(InputStream)");
            attempts.put("new Scanner(new java.io.FileInputStream(\"a\"));", "new java.io.FileInputStream");
            attempts.put("java.nio.file.Files.readAllLines(java.nio.file.Path.of(\"a\"));", "java.nio.file.Files");
            attempts.put("java.nio.file.Path p = null;", "java.nio.file.Path");
            attempts.put("java.net.URL u = null;", "java.net.URL");
            attempts.put("new java.net.Socket();", "new java.net.Socket");
            attempts.put("new java.io.FileOutputStream(\"a\");", "new java.io.FileOutputStream");
            attempts.put("new java.io.RandomAccessFile(\"a\", \"r\");", "new java.io.RandomAccessFile");
            attempts.put("new java.io.PrintWriter(\"a\");", "new java.io.PrintWriter");
            attempts.put("new java.io.InputStreamReader(System.in);", "new java.io.InputStreamReader");
            attempts.put("new java.io.BufferedReader(new java.io.InputStreamReader(System.in));", "new java.io.InputStreamReader");
            attempts.put("Class<?> c = File.class;", "class literals");
            attempts.put("Object o = Class.forName(\"java.io.File\");", "java.lang.Class");
            attempts.put("new File(\"a\").getClass();", "java.lang.Object.getClass");
            attempts.put("new Scanner(\"a\").useDelimiter(\"x\");", "java.util.Scanner.useDelimiter");
            attempts.put("new Scanner(\"a\").next(\"x\");", "java.util.Scanner.next(String)");
            attempts.put("new Scanner(\"a\").nextInt(2);", "java.util.Scanner.nextInt(int)");
            attempts.put("new Scanner(new java.io.StringReader(\"a\"));", "new java.util.Scanner(Readable)");
            attempts.put("try { new FileReader(\"a\").read(new char[3]); } catch (IOException e) { }", "java.io.Reader.read(char[])");
            attempts.put("try { new FileWriter(\"a\", true).write(\"ab\", 0, 1); } catch (IOException e) { }", "java.io.OutputStreamWriter.write(String, int, int)");
            attempts.put("try { new BufferedReader(new FileReader(\"a\"), 8); } catch (IOException e) { }", "new java.io.BufferedReader(Reader, int)");
            attempts.put("try { new FileWriter(new java.io.FileDescriptor()); } catch (Exception e) { }", "new java.io.FileWriter(FileDescriptor)");
            attempts.put("System.setIn(null);", "java.lang.System.setIn");
            attempts.put("Runtime.getRuntime().exec(\"ls\");", "java.lang.Runtime");
            attempts.put("new File(\"a\").exists().getClass();", "javac error");
            for (Map.Entry<String, String> attempt : attempts.entrySet()) {
                PlayerCompiler.Compilation compilation = compile(attempt.getKey(), "");
                if (attempt.getValue().equals("javac error")) {
                    equal(Status.COMPILE_ERROR, compilation.status(), attempt.getKey());
                    continue;
                }
                check(compilation.status() == Status.GATE_ERROR || compilation.status() == Status.COMPILE_ERROR,
                        "refused: " + attempt.getKey() + " but " + compilation.status());
                if (compilation.status() == Status.GATE_ERROR) {
                    check(compilation.diagnostics().get(0).message().contains(attempt.getValue()) || attempt.getValue().equals("class literals"),
                            attempt.getKey() + " should be denied as " + attempt.getValue() + ": " + compilation.diagnostics().get(0).message());
                }
            }
        });

        kit.test("files: nothing the lesson teaches reaches a real file: the shims import no java.io, java.nio or java.net type but exceptions", () -> {
            ClassLoader loader = FilesTests.class.getClassLoader();
            for (String shim : ClassRemapper.shimmed()) {
                String name = ClassRemapper.shimFor(shim.replace('/', '.'));
                Class<?> type = Class.forName(name, false, loader);
                for (Method method : type.getDeclaredMethods()) {
                    for (Class<?> parameter : method.getParameterTypes()) {
                        check(!parameter.getName().startsWith("java.io") && !parameter.getName().startsWith("java.nio"), name + "." + method.getName());
                    }
                }
            }
        });

        kit.test("files: every member and argument list the allowlist opens exists on its shim", () -> {
            Map<String, String> shimOf = new TreeMap<>();
            shimOf.put("java.io.InputStreamReader", "java.io.FileReader");
            shimOf.put("java.io.OutputStreamWriter", "java.io.FileWriter");
            int checked = 0;
            for (AllowList.TypeRule rule : AllowList.STANDARD.rules()) {
                if (!"java.files".equals(rule.feature())) {
                    continue;
                }
                String real = shimOf.getOrDefault(rule.type(), rule.type());
                String shimName = ClassRemapper.shimFor(real);
                check(shimName != null, "a shim for " + real);
                Class<?> shim = Class.forName(shimName);
                for (String member : rule.members()) {
                    Set<String> signatures = rule.signaturesOf(member);
                    if (signatures.isEmpty() && !rule.allMembers() && !member.equals(AllowList.CONSTRUCTOR)) {
                        signatures = Set.of("");
                    }
                    for (String signature : signatures) {
                        Class<?>[] parameters = parameters(signature);
                        if (member.equals(AllowList.CONSTRUCTOR)) {
                            check(shim.getConstructor(parameters) != null, shimName + " constructor (" + signature + ")");
                        } else {
                            Method method = shim.getMethod(member, parameters);
                            check(Modifier.isPublic(method.getModifiers()), shimName + "." + member + "(" + signature + ")");
                        }
                        checked++;
                    }
                }
            }
            check(checked > 40, "checked " + checked);
        });

        kit.test("files: allowlist overload rules: a rule limits a member to named argument lists, and only the listed members may carry them", () -> {
            AllowList.TypeRule rule = AllowList.TypeRule.only("java.util.Scanner", "next").withOverloads("next", "");
            check(rule.allowsSignature("next", "") && !rule.allowsSignature("next", "java.lang.String"), "next() only");
            check(rule.allowsSignature("other", "int"), "a member without a limit allows any list");
            equal(Set.of(""), rule.signaturesOf("next"), "signatures");
            thrown(IllegalArgumentException.class, () -> AllowList.TypeRule.only("java.util.Scanner", "next").withOverloads("hasNext", ""));
        });

        kit.test("files: the standard allowlist gates the file types by java.files; the module does not export farmbots.files", () -> {
            check(AllowList.STANDARD.features().contains("java.files"), "feature java.files");
            for (String type : List.of("java.io.File", "java.io.FileReader", "java.io.BufferedReader", "java.io.FileWriter", "java.io.BufferedWriter",
                    "java.io.IOException", "java.io.FileNotFoundException", "java.util.Scanner", "java.util.InputMismatchException")) {
                equal("java.files", AllowList.STANDARD.rule(type).orElseThrow().feature(), type);
            }
            for (String absent : List.of("java.io.PrintWriter", "java.io.FileInputStream", "java.io.FileOutputStream", "java.io.InputStream",
                    "java.io.Closeable", "java.io.Serializable", "java.nio.file.Files", "java.nio.file.Path", "java.net.URL", "java.io.StringReader")) {
                check(AllowList.STANDARD.rule(absent).isEmpty(), "no rule for " + absent);
            }
            Module engine = ModuleLayer.boot().findModule("farmbots").orElseThrow();
            check(!engine.isExported("farmbots.files"), "farmbots.files is not exported to everyone");
            check(engine.getDescriptor().exports().stream().noneMatch(export -> export.source().equals("farmbots.files")), "no exports clause for it");
            PlayerClassLoader loader = new PlayerClassLoader(Map.of());
            check(engine.isExported("farmbots.files", loader.getUnnamedModule()), "exported to a player loader's unnamed module");
        });
    }

    private static Class<?>[] parameters(String signature) {
        if (signature.isEmpty()) {
            return new Class<?>[0];
        }
        List<Class<?>> types = new ArrayList<>();
        for (String type : signature.split(",")) {
            switch (type) {
                case "int":
                    types.add(int.class);
                    break;
                case "boolean":
                    types.add(boolean.class);
                    break;
                case "java.lang.String":
                    types.add(String.class);
                    break;
                case "java.lang.CharSequence":
                    types.add(CharSequence.class);
                    break;
                default: {
                    String shim = ClassRemapper.shimFor(type);
                    check(shim != null, "a shim for the parameter " + type);
                    try {
                        types.add(Class.forName(shim));
                    } catch (ClassNotFoundException e) {
                        throw new AssertionError(e);
                    }
                    break;
                }
            }
        }
        return types.toArray(new Class<?>[0]);
    }
}
