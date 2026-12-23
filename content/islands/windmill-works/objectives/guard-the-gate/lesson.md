# Guard the Gate

Bossy puts 3 guards on the mill's order form. The farm calls your 3 methods with many texts.

- validName: return true when the name has 3 to 12 characters and every one is a letter (A-Z or a-z) or a digit. validName("abc") is true; validName("ab") is false; validName("red barn") is false, because of the space.
- escape: return the text made safe to show on a page. Replace `&` with `&amp;`, `<` with `&lt;`, `>` with `&gt;`, `"` with `&quot;` and `'` with `&#39;`. Each character of the input is replaced once, so an `&` that your method writes is never replaced again. `escape("<b>")` is `"&lt;b&gt;"`; `escape("&lt;")` is `"&amp;lt;"`.
- strongPassword: return true when the password has at least 8 characters and at least one digit, one capital letter and one small letter. strongPassword("Ab3defgh") is true; strongPassword("abcdefg123") is false, because there is no capital.

The code you start with has the outer lines of all 3 methods written. 4 places are left for you: the check inside validName and its last return, the single quote in escape, and the small letter check with the last return in strongPassword. Until they are done it refuses every name.

## Lesson: Defending a network (A2.4.3)

### Why here

You can now spot an attack. A guard goes further: it stops the bad input from doing any harm. The mill's order form needs guards at the gate.

### Explain

A **countermeasure** is a step that blocks or limits an attack. Some of the main ones:

- **Input validation**: check every input before the program uses it. An **allow-list**, also called a **whitelist**, says what is permitted (letters and digits only) and rejects everything else. A **block-list**, also called a **blacklist**, says what is banned and lets the rest through. The allow-list is safer, because attackers are good at finding marks nobody thought to ban.
- **Output encoding**: change special characters so a page shows them as text instead of running them. A script tag turns into harmless words, because `<` becomes `&lt;`. This is called escaping.
- **Password rules**: a minimum length and a mix of capital letters, small letters and digits make guessing harder.
- **Multi-factor authentication**: a login needs 2 or more proofs, such as a password plus a code from a phone.

One line each for other defences:

- **Encryption in transit** (TLS/SSL, with a certificate that proves the site is real) scrambles data on the wire.
- A **VPN** wraps a connection in an encrypted tunnel.
- A **firewall** filters traffic by rules; intrusion detection spots suspicious traffic and intrusion prevention blocks it.
- **Email filtering** catches phishing and malware before a person sees them.
- **Keeping software updated** closes known flaws.
- A **content security policy** tells a browser which scripts a page may run. It blocks hidden scripts.
- **DDoS mitigation tools** counter a DDoS attack: a flood of requests from many computers. They spot the flood and filter it out, so real users still get in.
- **Regular security testing** finds weak spots before an attacker does. **Staff training** teaches people to spot phishing.
- A wireless network can filter by **MAC** address, a number that names each device. A **whitelist** lets only listed devices join. A **blacklist** bans listed ones.

### Worked example

```java
public class Example {
    public static boolean validPin(String text) {
        if (text.length() != 4) {
            return false;
        }
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c < '0' || c > '9') {
                return false;
            }
        }
        return true;
    }

    public static void main(String[] args) {
        System.out.println(validPin("4096"));
        System.out.println(validPin("12a4"));
        System.out.println(validPin("123"));
    }
}
```

Output:

```text
true
false
false
```

### Walk through it

| Input | Length 4? | Every character a digit? | Result |
|---|---|---|---|
| "4096" | yes | yes | true |
| "12a4" | yes | no: 'a' at index 2 | false |
| "123" | no | not checked | false |

The check lists what is allowed (digits) and rejects the rest. It does not try to list every bad mark.

### Watch out

- Replace `&` first when you chain replace calls, or the `&` in `&lt;` gets replaced again. A character loop avoids this, because each character is handled once.
- An allow-list loop must return false at the first bad character, and true only after the whole loop.
- A password needs all 3 kinds of character, so use 3 separate flags, not one.
