# Safe Reading

The moisture sensor sends its readings as text, and some arrive garbled. The farm calls your 2 methods with many different texts.

- reading: return the number the text holds. reading("42") is 42. When the text is not a whole number, return -1: reading("4x") is -1.
- share: return crops divided by baskets, as a whole number. share("12", "4") is 3. When either text is not a whole number, return -1. When baskets is 0, return -2.

A good text is 1 to 4 digits and nothing else. A garbled text has a letter, a dot, a space or a symbol in it, or is empty. No text has a plus or minus sign. A garbled text counts first: share("x", "0") is -1, not -2.

The code you start with crashes on the first garbled text. Make it safe.

## Lesson: Handling errors with try and catch (B2.1.3)

### Why here

Sensors fail and people mistype. A farm program that stops at the first bad reading leaves the field dry. Bossy wants code that notices the problem and carries on.

### Explain

Some calls can fail while the program runs. When one fails, Java throws an **exception**: an object that says what went wrong. If nothing catches it, the method stops at that line and the run ends with an error.

A program can fail for 3 reasons:

- The input is unexpected, like the text 4x where a number should be.
- A resource is missing, like a file that is not there.
- The code has a logic error: a bug that gives a wrong answer.

try and catch handle the first 2. A logic error needs a fix in the code.

3 keywords handle exceptions:

- **try** holds the lines that might fail.
- **catch** names one kind of exception and holds the lines to run if it is thrown. The rest of the try block is skipped.
- **finally** holds lines that always run last, whether the try block failed or not. Use it to tidy up.

2 exceptions you will meet first:

- Integer.parseInt(text) throws a NumberFormatException when the text is not a whole number.
- Dividing a whole number by 0 throws an ArithmeticException.

A try block can have more than one catch block, one for each kind of exception.

### Worked example

```java
public class Example {
    public static int perCrate(int coins, int crates) {
        try {
            int each = coins / crates;
            System.out.println("each crate gets " + each);
            return each;
        } catch (ArithmeticException e) {
            System.out.println("no crates to fill");
            return 0;
        } finally {
            System.out.println("checked " + coins + " coins");
        }
    }

    public static void main(String[] args) {
        int first = perCrate(12, 4);
        int second = perCrate(7, 0);
        System.out.println(first + " " + second);
    }
}
```

Output:

```text
each crate gets 3
checked 12 coins
no crates to fill
checked 7 coins
3 0
```

### Walk through it

| Call | What the try block does | catch runs? | finally prints | Returns |
|---|---|---|---|---|
| perCrate(12, 4) | 12 / 4 gives 3; prints "each crate gets 3" | no | checked 12 coins | 3 |
| perCrate(7, 0) | 7 / 0 throws; the print is skipped | yes: prints "no crates to fill" | checked 7 coins | 0 |

In the second call the line that prints "each crate gets" never runs: the exception jumps straight to the catch block. The finally block runs both times, even though each path has already reached a return.

### Watch out

- Code after the failing line inside try does not run. Put only the risky lines and the lines that depend on them in the try block.
- A catch block handles only the kind of exception it names. catch (NumberFormatException e) does not catch a division by 0.
- Do not leave a catch block empty. Return a fallback value or report the problem, or the error stays hidden.
