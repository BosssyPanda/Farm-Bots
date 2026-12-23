# Signal Codes

The lighthouse sends words as bits and sizes pictures in bytes. The farm calls your 3 methods with many words, bit texts and picture sizes.

- encode: each character of the word becomes its character code written as 8 binary digits. Join the codes with single spaces. encode("Hi") is "01001000 01101001". The word has 0 to 6 characters from A-Z, a-z and 0-9, and an empty word gives "".
- decode: the reverse. decode("01001000 01101001") is "Hi". An empty text gives "".
- imageBytes: a picture stores one colour number per pixel. Bits per pixel is the smallest number of bits that can count the colours: 2 colours need 1, 3 or 4 need 2, 5 to 8 need 3, and 256 need 8. Total bits is width times height times bits per pixel. Return the bytes needed: total bits divided by 8, rounded up. imageBytes(3, 3, 2) is 9 bits, so 2 bytes. Width and height are 1 to 64, and colours is 2 to 256.

The code you start with already holds bitsOf, decode and imageBytes, finished. You write the loop of encode, so it is wrong from the first word until you do. Write the binary digits by hand: the farm refuses the ready-made converters here (Integer.toBinaryString, Integer.parseInt and their relatives).

## Lesson: How binary stores numbers, text, images and sound (A1.2.2)

### Why here

A lamp can only be on or off. Everything the lighthouse sends, from a ship's name to a photo of the coast, has to be turned into ones and zeros first. Bossy wants to know how many bits each message needs.

### Explain

A **bit** is one binary digit, 0 or 1. A **byte** is a group of 8 bits. A byte can hold 256 different values, from 0 to 255.

- **Whole numbers** are stored in binary. More bits means bigger numbers.
- A **character** is stored as a code number. The letter A is 65, B is 66, and a is 97. A string is stored as the codes of its characters, in order. A common code table is ASCII, and Unicode is a bigger one that covers many alphabets.
- An **image** is a grid of **pixels**, the small dots of the picture. Each pixel holds a colour number. With 2 colours one bit is enough. With 256 colours you need 8 bits. The size of the picture is width times height times bits per pixel.
- **Sound** is measured thousands of times a second. Each measurement, a **sample**, is stored as a number.
- Video is many images shown one after another, plus sound.

More bits give more detail, such as more colours or a smoother sound, but they also use more storage. Storage is counted in bytes, and a byte has 8 bits, so a size in bits is divided by 8 and rounded up.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        String word = "Dog";
        int bytes = 0;
        for (int i = 0; i < word.length(); i++) {
            char letter = word.charAt(i);
            int code = letter;
            System.out.println(letter + " has code " + code);
            bytes = bytes + 1;
        }
        System.out.println(bytes + " bytes");
    }
}
```

Output:

```text
D has code 68
o has code 111
g has code 103
3 bytes
```

### Walk through it

| i | letter | code | bytes after |
|---|---|---|---|
| 0 | D | 68 | 1 |
| 1 | o | 111 | 2 |
| 2 | g | 103 | 3 |

Each letter is stored as one number, and each number fits in one byte, so a 3-letter word takes 3 bytes.

### Watch out

- Dividing the bits by 8 drops the remainder. 9 bits need 2 bytes, so add 7 before you divide.
- The code of the digit character '7' is 55, not 7. Characters and numbers are different things.
- Bits per pixel counts how many bits can tell the colours apart. 3 colours need 2 bits, not 1.5.
