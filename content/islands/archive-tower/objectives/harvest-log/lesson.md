# The Harvest Log

Every harvest on the farm is written down in the Archive. The day's harvest file holds one number on each line: the crates that harvest filled. The farm calls your method with the name of that file.

- logHarvest: add up the numbers in the file, add 1 line to the end of log.txt that says "Total: " and the total, and return the total.
- log.txt may already hold lines from earlier days. They must stay, and the new line goes after them.
- When the harvest file is not in the folder, write nothing and return -1.
- There are 0 to 6 harvests in a file, each from 1 to 40 crates.

The starter returns 0 and writes nothing, so it is wrong whenever the file holds a harvest.

## Lesson: Reading and Writing Text Files

### Why here

The Archive keeps the farm's records in files, so they are still there tomorrow. Bossy needs to read the day's harvest from one file and add the total to another.

### Explain

A **text file** is a file that holds plain text, such as numbers and words. Your program can **read** a file to get the text out of it, and **write** a file to put text in. In this game, every file lives in the Archive's own folder, and that folder holds only the files the farm puts there.

To read a file, make a `Scanner` from a `File`. A `File` stands for the file with that name. A `Scanner` reads the text one piece at a time. `hasNextInt()` asks whether a whole number comes next, `nextInt()` reads it, and `hasNextLine()` and `nextLine()` do the same for a whole line. `close()` says you are done with the file.

A `BufferedReader` is another way to read. Write `new BufferedReader(new FileReader("harvest.txt"))`. Its `readLine()` gives the next line. At the end of the file it gives `null`, which means no line is left.

To write a file, make a `FileWriter` with the file's name. `write` puts text in. Writing a `\n` ends a line. A writer keeps its text until you call `close()`, so a writer that is never closed loses what you wrote.

A `FileWriter` made with just a name starts the file again, which throws away what it held. Add `true` as the second value, as in `new FileWriter("log.txt", true)`, and it **appends**: the new text goes at the end and the old lines stay.

Reading and writing can fail. An **exception** is Java's way of saying that something went wrong while the program ran. Reading a file that is not there throws a `FileNotFoundException`, and writing can throw an `IOException`. Put the risky lines in a `try` block, and the lines that deal with the problem in a `catch` block. Java makes you do this for files.

### Worked example

```java
import java.io.File;
import java.io.FileNotFoundException;
import java.util.Scanner;

public class Example {
    public int countLines(String fileName) {
        int count = 0;
        try {
            Scanner in = new Scanner(new File(fileName));
            while (in.hasNextLine()) {
                in.nextLine();
                count = count + 1;
            }
            in.close();
        } catch (FileNotFoundException e) {
            return -1;
        }
        return count;
    }
}
```

If crates.txt holds the lines 12, 7 and 20, countLines("crates.txt") returns 3. If the file is not there, it returns -1.

### Walk through it

| Step | What happens | count |
|---|---|---|
| Start | The Scanner opens crates.txt | 0 |
| Line 1 | hasNextLine is true, nextLine reads 12 | 1 |
| Line 2 | hasNextLine is true, nextLine reads 7 | 2 |
| Line 3 | hasNextLine is true, nextLine reads 20 | 3 |
| End | hasNextLine is false, the loop stops | 3 |

### Watch out

- A file that is not in the folder throws an exception. Catch it, or the program stops.
- Call `close()` on a writer. Without it, the text is lost.
- `new FileWriter("log.txt")` starts the file again. Add `true` to keep the old lines.
