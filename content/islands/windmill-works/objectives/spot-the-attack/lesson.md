# Spot the Attack

The mill's order form takes text from strangers. Some of that text is trouble. The farm calls your three methods with many texts.

- injection: return true when the input has a single quote `'`, a semicolon `;` or two dashes in a row `--`. `injection("admin--")` is true; `injection("well-known")` is false, because it has only one dash.
- script: return true when the input has `<script`, in any mix of capital and small letters. `script("<SCRIPT>")` is true; `script("< script>")` is false, because of the space.
- weakPassword: return true when the password has fewer than 8 characters or has no digit. weakPassword("carrots7") is false; weakPassword("mushroom") is true.

The starter answers false every time, so it lets every attack through.

## Lesson: How networks get attacked (A2.4.2)

### Why here

The windmill's order form is open to the whole internet. Anyone can type anything into it. Before Bossy can guard it, the code has to recognise what trouble looks like.

### Explain

A **vulnerability** is a weakness that an attacker can use. Some common ones:

- **SQL injection**: the program glues typed text into a database command. A clever input then becomes part of the command and runs as code. The textbook idea is a name box where the attacker types `' OR '1'='1`, which makes the database test always true and hand back every row.
- **Cross-site scripting (XSS)**: an attacker hides a script in text, such as a comment. A web page later shows that text to other people, and their browsers run the script.
- **Weak authentication**: short or easy-to-guess passwords let an attacker log in as someone else.

Other threats, one line each:

- **Phishing**: a fake message that tricks a person into giving away a password or clicking a bad link.
- **Malware**: harmful software, such as a virus, that runs on a device.
- **Denial of service (DDoS)**: a flood of requests from many machines that keeps real users out.
- **Man in the middle**: an attacker sits between two parties and reads or changes their messages.
- **Unpatched software**: known flaws left open because updates were not installed.
- **Insecure protocols**: sending data in plain text instead of encrypted.
- **Zero-day flaw**: a flaw the maker does not know about yet, so no fix exists.

Spotting these marks in text is the first step. The next lesson is about blocking them.

### Worked example

```java
public class Example {
    public static int oddMarks(String text) {
        int count = 0;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            boolean letter = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
            boolean digit = c >= '0' && c <= '9';
            if (!letter && !digit) {
                count = count + 1;
            }
        }
        return count;
    }

    public static void main(String[] args) {
        System.out.println(oddMarks("order 66"));
        System.out.println(oddMarks("a-b-c"));
        System.out.println(oddMarks(""));
        System.out.println(oddMarks("Hi, you."));
    }
}
```

Output:

```text
1
2
0
3
```

### Walk through it

| Text | Characters that are not letters or digits | Count |
|---|---|---|
| "order 66" | the space | 1 |
| "a-b-c" | two dashes | 2 |
| "" | none | 0 |
| "Hi, you." | the comma, the space, the full stop | 3 |

The loop looks at one character at a time and counts the ones that fail both tests. The empty text has no characters, so the loop never runs and the count stays 0.

### Watch out

- indexOf returns -1 when there is no match, and 0 when the match is at the start. Test >= 0, not > 0.
- Two dashes means side by side. "well-known" has one dash and is fine.
- When you slide a window along a text, stop early enough that the window fits: i + 7 <= input.length().
