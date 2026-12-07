package farmbots.verify;

import java.util.Objects;

/** One player file as the editor holds it: its name (such as Strategy.java) and its text. */
public record SourceFile(String name, String content) {
    public SourceFile {
        Objects.requireNonNull(name, "name");
        Objects.requireNonNull(content, "content");
    }
}
