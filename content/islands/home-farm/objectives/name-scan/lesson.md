# Scan the Names

Bossy sorts the seed bags by their letters. Write the method countLetter: the farm calls it with a crop's name, such as "CARROT", and one letter, such as "R", both in capitals. It returns how many times the letter appears in the name, so countLetter("CARROT", "R") is 2.

Names run from 3 letters, such as "PEA", up to 11, "CAULIFLOWER". Some letters are not in the name at all: then the answer is 0.

Lesson: [Substrings](lesson:B2.1.2)

## Lesson: Extracting and changing substrings (B2.1.2)

### Why here

Bossy sorts seed bags by the letters in their names. Counting a letter means looking at a name 1 letter at a time. A substring does exactly that.

### Explain

A **String** is a row of characters. A character is 1 letter or symbol. Each character has an **index**, its place in the row, and the first index is 0.

In "CORN", C has index 0, O has 1, R has 2 and N has 3. `length()` gives the number of characters: 4. So the last index is `length() - 1`, which is 3.

A **substring** is a part of a String. These calls find and take parts out. Here `name` stands for any String:

- `substring(start, end)` takes the characters from `start` up to, but not including, `end`.
- `substring(start)` takes everything from `start` to the end.
- `charAt(i)` gives the 1 character at index `i`. Its type is char, not String.
- `indexOf("L")` gives the index of the first L. It gives -1 when the text is not there.

A String never changes in place. Each call below returns a new String. Store the result in a variable to keep it.

- **Altering**: `toUpperCase()` and `toLowerCase()` change the case of every letter.
- **Concatenating**: `+` joins 2 Strings into 1.
- **Replacing**: `replace("L", "l")` swaps every L for an l.

### Worked example

The `main` method is where a program starts. `System.out.println(x)` shows `x` as 1 line of output.

```java
public class Example {
    public static void main(String[] args) {
        String name = "CAULIFLOWER";
        System.out.println(name.length());
        System.out.println(name.charAt(0));
        System.out.println(name.substring(0, 4));
        System.out.println(name.substring(7));
        System.out.println(name.indexOf("L"));
        String start = name.substring(0, 1);
        String rest = name.substring(1).toLowerCase();
        System.out.println(start + rest);
        System.out.println(name.replace("L", "l"));
        System.out.println(name.indexOf("Z"));
    }
}
```

Output:

```text
11
C
CAUL
OWER
3
Cauliflower
CAUlIFlOWER
-1
```

### Walk through it

| Call | Result | Why |
|---|---|---|
| name.length() | 11 | The name has 11 letters, at indexes 0 to 10. |
| name.charAt(0) | C | Index 0 is the first letter. |
| name.substring(0, 4) | CAUL | Indexes 0, 1, 2 and 3. Index 4 is left out. |
| name.substring(7) | OWER | From index 7 to the end. |
| name.indexOf("L") | 3 | The first L is at index 3. |
| start + rest | Cauliflower | 1 capital joined to the small letters. |
| name.replace("L", "l") | CAUlIFlOWER | Both L letters changed. |
| name.indexOf("Z") | -1 | There is no Z. |

### Watch out

- The end index of `substring(start, end)` is not included. `substring(0, 4)` gives 4 letters.
- An index past the last letter stops the program with an error. Keep every index below `length()`.
- `name.replace("L", "l")` leaves `name` as it was. Write `name = name.replace("L", "l");` to keep the change.
- Compare Strings with `equals`, not `==`. `equals` is true when the letters match. `==` does not compare the letters.
