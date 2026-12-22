# The Harvest Log

Every harvest on the farm is written down in the Archive. The day's harvest file holds one number on each line: the crates that harvest filled. The farm calls your method with the name of that file.

- logHarvest: add up the numbers in the file, add 1 line to the end of log.txt that says "Total: " and the total, and return the total.
- log.txt may already hold lines from earlier days. They must stay, and the new line goes after them.
- When the harvest file is not in the folder, write nothing and return -1.
- There are 0 to 6 harvests in a file, each from 1 to 40 crates.

The code you start with returns 0 and writes nothing, so it is wrong whenever the file holds a harvest.

## Lesson: Reading and writing text files (B2.5.1)

### Why here

The farm's records must still be there tomorrow. Variables vanish when the program ends, but a file stays. Bossy reads the day's harvest from 1 file and adds to the log in another.

### Explain

A **text file** holds plain text on the disk. A program opens a file in 1 of 3 **modes**:

- **Read**: take text out of an existing file. The file stays as it is.
- **Write**: put text in. The file starts again, so its old text is lost.
- **Append**: put text in at the end. The old text stays.

**Reading**: a `Scanner` made from a `File` reads the text piece by piece. `new File("log.txt")` stands for the file with that name.

`hasNextLine()` asks whether a line is left, and `nextLine()` reads it. `hasNextInt()` and `nextInt()` do the same for whole numbers.

A `BufferedReader` made from a `FileReader` reads a line with `readLine()`. At the end of the file, it gives `null`, which means no value.

**Writing**: a `FileWriter` made with only a name is in write mode. Add `true` as a second value, as in `new FileWriter("log.txt", true)`, for append mode. `write` puts text in, and `\n` ends a line.

**Closing**: `close()` says the work is done. A writer holds its text until it is closed, so an unclosed writer can lose what was written. Close a reader too, to free the file.

Files can fail. A missing file raises a `FileNotFoundException` when it is opened to read. Writing can raise an `IOException`. `FileNotFoundException` is a kind of `IOException`.

Put the file lines in `try`, and the answer to the failure in `catch`.

### Worked example

`main` is where the program starts. The `import` lines fetch the file tools, and `static` makes the example run: ignore both. `System.out.println(x)` shows `x` as 1 line of output.

```java
import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.io.FileWriter;
import java.io.IOException;
import java.util.Scanner;

public class Example {
    public static void main(String[] args) {
        try {
            FileWriter first = new FileWriter("log.txt");
            first.write("Crates: 12\n");
            first.close();
            FileWriter more = new FileWriter("log.txt", true);
            more.write("Crates: 7\n");
            more.close();

            Scanner in = new Scanner(new File("log.txt"));
            int lines = 0;
            while (in.hasNextLine()) {
                System.out.println(in.nextLine());
                lines = lines + 1;
            }
            in.close();
            System.out.println(lines + " lines");

            BufferedReader reader = new BufferedReader(new FileReader("log.txt"));
            System.out.println("first: " + reader.readLine());
            reader.close();

            Scanner missing = new Scanner(new File("none.txt"));
            System.out.println("not reached");
        } catch (IOException e) {
            System.out.println("no file");
        }
    }
}
```

Output:

```text
Crates: 12
Crates: 7
2 lines
first: Crates: 12
no file
```

### Walk through it

| Step | Mode | File holds afterwards |
|---|---|---|
| FileWriter("log.txt"), write, close | write | Crates: 12 |
| FileWriter("log.txt", true), write, close | append | Crates: 12 and Crates: 7 |
| Scanner loop | read | Unchanged. 2 lines are printed. |
| BufferedReader, readLine | read | Unchanged. The first line is printed. |
| Scanner on none.txt | read | The file is missing, so the catch block runs. |

### Watch out

- Without the `true`, a writer starts the file again. The old lines are gone.
- Without `close()`, the last text may never reach the file.
- A `Scanner` loop must ask `hasNextLine()` before `nextLine()`. Reading past the end throws an error.
