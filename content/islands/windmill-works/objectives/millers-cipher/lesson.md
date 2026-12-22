# Miller's Cipher

The miller sends orders to the harbor, and nobody on the road should read them. The farm calls your 3 methods with many different messages and keys.

- lock: a shift cipher with a shared key. Each capital letter moves key places on through the alphabet, wrapping from Z round to A. Spaces stay as they are. lock("XYZ", 3) is "ABC". A message has 1 to 20 characters, capitals and single spaces; the key is 1 to 25.
- unlock: the same key undoes it. unlock("ABC", 3) is "XYZ".
- seal: the step used by public-key systems. Return message to the power key, as the remainder on dividing by modulus. Multiply key times, taking the remainder after every multiplication so the numbers stay small. seal(4, 3, 33) is 31, because 4 * 4 * 4 = 64 and 64 % 33 = 31. Sealing with a public key and then with the matching private key gives the message back. The modulus is the product of 2 different small primes, at most 437; the key is at least 1 and smaller than the modulus; the message is from 2 to modulus - 1.

The code you start with returns an empty text and 0, so it fails on the first message.

## Lesson: Encryption (A2.4.4)

### Why here

A message in plain words can be read by anyone who picks it up. The miller locks it first, and only the right key opens it.

### Explain

**Encryption** scrambles data so that only people with the right key can read it. The original message is the **plaintext**. The scrambled result is the **ciphertext**. The **key** is the secret value that controls the scrambling.

- **Symmetric** encryption uses one shared key to lock and to unlock. It is fast. The weak point is the key itself: it must reach the other side safely.
- **Asymmetric** encryption uses a pair of keys. A **public key** may be given to anyone, and anyone can use it to lock a message. Only the owner holds the matching **private key**, which unlocks it. There is no shared secret to send. It is slower than symmetric.
- Real systems use both: the slow asymmetric step passes a fresh key safely, and then the fast symmetric step carries the bulk of the data.
- A **digital certificate** is a public key signed by a trusted authority. It tells you whose key it is, so you do not lock a message for an impostor.
- Keys must be made, stored and replaced with care. A strong cipher with a leaked key protects nothing.

### Worked example

```java
public class Example {
    public static String mirror(String text) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            out.append((char) ('a' + ('z' - c)));
        }
        return out.toString();
    }

    public static void main(String[] args) {
        String plain = "wheat";
        String secret = mirror(plain);
        System.out.println("plaintext: " + plain);
        System.out.println("ciphertext: " + secret);
        System.out.println("same key again: " + mirror(secret));
    }
}
```

Output:

```text
plaintext: wheat
ciphertext: dsvzg
same key again: wheat
```

### Walk through it

| Letter | 'z' - letter | 'a' + that | Locked |
|---|---|---|---|
| w | 3 | 'd' | d |
| h | 18 | 's' | s |
| e | 21 | 'v' | v |
| a | 25 | 'z' | z |
| t | 6 | 'g' | g |

The mirror swaps a with z, b with y, and so on. Doing it twice puts every letter back, so one rule serves as both the lock and the unlock. That is a symmetric cipher: the same secret does both jobs.

### Watch out

- A shift past Z must wrap round to A. Take the remainder after dividing by 26.
- Moving back can go below 0 in Java arithmetic. Add 26 before taking the remainder.
- In seal, take the remainder after every multiplication. Raising first and dividing last overflows for large keys.
