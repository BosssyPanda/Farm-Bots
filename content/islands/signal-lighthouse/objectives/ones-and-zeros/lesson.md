# Ones and Zeros

The lighthouse talks in ones and zeros, and the harbor logbook talks in hex. The farm calls your 4 methods with many numbers and texts.

- toBinary: number is 0 to 255. Return it in binary with no leading zeros. toBinary(10) is "1010". toBinary(0) is "0".
- fromBinary: bits is 1 to 8 characters, each 0 or 1, and may start with zeros. fromBinary("00010000") is 16.
- toHex: number is 0 to 65535. Return it in hexadecimal with capital letters and no leading zeros. toHex(171) is "AB". toHex(0) is "0".
- fromHex: hex is 1 to 4 characters from 0-9 and A-F, and may start with zeros. fromHex("0A") is 10.

Write the conversions by hand with loops. The farm refuses the ready-made converters here (Integer.toBinaryString, Integer.toHexString, Integer.toString, Integer.parseInt, Integer.valueOf and the same ones on Long). The code you start with already holds toHex and fromHex, finished, as the pattern. You write the loop of toBinary and the loop of fromBinary, so it is wrong until you do.

## Lesson: Binary and hexadecimal numbers (A1.2.1)

### Why here

A lamp is either on or off, so the lighthouse sends its messages as ones and zeros. People read long strings of ones and zeros badly, so the logbook writes them in hex. Bossy wants you to move between all 3 ways of writing a number.

### Explain

A number system writes numbers with **place value**: each place is worth the base times the place to its right.

- **Decimal** is base 10. Its places are worth 1, 10, 100 and 1000, and it has 10 digits, 0 to 9.
- **Binary** is base 2. Its places are worth 1, 2, 4, 8, 16, 32, 64 and 128, and it has 2 digits, 0 and 1. One binary digit is a **bit**.
- **Hexadecimal** (hex) is base 16. Its places are worth 1, 16, 256 and 4096. It needs 16 digits, so after 9 it uses A for 10, B for 11, C for 12, D for 13, E for 14 and F for 15.

To turn a decimal number into another base, divide by the base again and again. Each remainder is the next digit, starting at the right. Stop when the number reaches 0.

To turn text into a decimal number, start a total at 0. For each digit from the left, multiply the total by the base and add the digit. Or add up the place value of each place that holds a 1.

One hex digit is exactly 4 bits. So convert group by group: 1010 is A, and 1111 is F. Hex is short and easy to read, so people use it for long binary values.

### Worked example

```java
public class Example {
    public static int countOnes(int number) {
        int ones = 0;
        int rest = number;
        while (rest > 0) {
            ones = ones + rest % 2;
            rest = rest / 2;
        }
        return ones;
    }
    public static void main(String[] args) {
        int[] numbers = {5, 6, 7, 8};
        for (int i = 0; i < numbers.length; i++) {
            System.out.println(numbers[i] + " -> " + countOnes(numbers[i]));
        }
    }
}
```

Output:

```text
5 -> 2
6 -> 2
7 -> 3
8 -> 1
```

### Walk through it

The example counts the 1 bits of a number. It divides by 2 again and again and counts the remainders that are 1.

| Call | rest at each step | remainders | ones |
|---|---|---|---|
| countOnes(6) | 6, 3, 1 | 0, 1, 1 | 2 |
| countOnes(8) | 8, 4, 2, 1 | 0, 0, 0, 1 | 1 |

The remainders, read from the last to the first, are the binary digits: 6 is 110 and 8 is 1000.

### Watch out

- The first remainder is the right-most digit. Put each new digit in front of the text, not behind it.
- Zero is a special case: the loop never runs for 0, so the text stays empty. Return "0".
- In hex, 10 is the single digit A, not the 2 characters 1 and 0. Look the digit up instead of joining numbers.
