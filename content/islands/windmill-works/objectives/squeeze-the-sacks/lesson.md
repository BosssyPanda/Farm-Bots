# Squeeze the Sacks

The mill stores a row of sacks as capital letters, one letter per sack: W wheat, C corn, P pumpkin, B bean. A long row takes room, so Bossy wants it packed. The farm calls your 2 methods with many different rows.

- compress: return the packed text. Each run of the same letter becomes the run's length, then the letter. compress("WWWWCCP") is "4W2C1P". A run can be 10 or longer: 12 W in a row give "12W". An empty row gives "".
- expand: the reverse. expand("4W2C1P") is "WWWWCCP". expand("12W") is 12 W, so read all the digits before a letter as one number.

A row has 0 to 24 letters. 2 neighbouring runs never share a letter. A row with no repeats packs to a longer text: "WCP" gives "1W1C1P".

The code you start with has expand written already. compress is missing the lines that end a run, so it returns an empty text and fails on the first row that is not empty.

## Lesson: Compression (A1.1.8)

### Why here

Sacks, files and photos all pile up. Packing the row into a short text saves room in the mill store, and unpacking brings every sack back.

### Explain

**Compression** stores data in fewer bits. There are 2 families.

- **Lossless** compression keeps everything: the exact original comes back after unpacking. Run-length encoding is lossless. So are dictionary methods, which replace repeated pieces with short codes from a list.
- **Lossy** compression throws away detail that the eye or ear barely misses, for a much smaller file. JPEG pictures and MP3 sound are lossy. They use **transform coding**. It changes the data into a form where the weak parts stand out. Then it drops them and keeps the strong parts. The lost detail never comes back.

**Run-length encoding** (RLE) replaces each run of the same value with the value and the length of the run. It helps only when runs are long. When no 2 neighbours match, every run has length 1 and the packed text is longer than the original.

- Use lossless when every bit matters, such as a program or a spreadsheet.
- Use lossy when small size matters more than perfect detail, such as a holiday photo.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        String tiles = "UUURRUUUU";
        int runs = 0;
        int length = 1;
        for (int i = 1; i <= tiles.length(); i++) {
            if (i == tiles.length() || tiles.charAt(i) != tiles.charAt(i - 1)) {
                runs++;
                System.out.println("run " + runs + ": " + tiles.charAt(i - 1) + " x " + length);
                length = 1;
            } else {
                length++;
            }
        }
        System.out.println(runs + " runs");
    }
}
```

Output:

```text
run 1: U x 3
run 2: R x 2
run 3: U x 4
3 runs
```

### Walk through it

| i | tile at i | same as before? | length after | prints |
|---|---|---|---|---|
| 1 | U | yes | 2 | |
| 2 | U | yes | 3 | |
| 3 | R | no, run ends | 1 | run 1: U x 3 |
| 4 | R | yes | 2 | |
| 5 | U | no, run ends | 1 | run 2: R x 2 |
| 6 to 8 | U | yes | 4 | |
| 9 | end of text | run ends | 1 | run 3: U x 4 |

The loop runs one step past the last tile, so the last run is reported too. Without that step the final run would be lost.

### Watch out

- The last run ends when the loop ends, not when the letter changes. Write it after the loop, or the packed text misses its tail.
- A length can have more than one digit. Reading only one digit turns "12W" into one W, or "1" and "2" apart.
- Run-length encoding can make data longer. Compression is not always a gain.
