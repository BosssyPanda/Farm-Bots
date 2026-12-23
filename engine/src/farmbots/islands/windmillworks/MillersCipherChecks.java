package farmbots.islands.windmillworks;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import farmbots.harness.Values;
import java.util.List;

/**
 * millers-cipher (Windmill Works, IB A2.4.4 encryption): the player's Strategy declares
 * {@code String lock(String message, int key)}, {@code String unlock(String secret, int key)} and
 * {@code long seal(long message, long key, long modulus)}. lock moves each capital letter key places on through
 * the alphabet (Z wraps to A) and leaves spaces alone; unlock undoes it with the same key; seal is the
 * asymmetric step, message to the power key, remainder on dividing by modulus. The harness calls each method
 * itself (wrapper none): case i calls lock, unlock or seal when i % 3 is 0, 1 or 2; 8 cases each, round = i / 3.
 * A message is 1 to 20 characters, capitals and single spaces, never starting or ending with a space; key 1 to 25.
 *
 * <p>Rounds, the same shape on every seed. lock: round 0 "A" with key 1; round 1 "XYZ" with key 3 (the wrap);
 * round 2 "MILL AT DAWN" with key 13; round 3 a random message with key 25. unlock: the same four, mirrored
 * (the secret is the locked form of the message). seal: round 0 key 1 (the message comes back unchanged);
 * round 1 modulus 143 (11 and 13) with public key 7; round 2 modulus 143 with private key 103 applied to a
 * number that was sealed with 7 (the answer is the original message). The other rounds pick two different
 * primes from 5, 7, 11, 13, 17, 19, 23, a public key e from 3, 5, 7, 11, 13, 17 that shares no factor with
 * (p - 1)(q - 1), the private key d with e * d % phi == 1, and use the public key on a message or the private
 * key on a sealed number with equal chance.
 */
public final class MillersCipherChecks implements ObjectiveChecks {
    private static final String LOCK = "lock";
    private static final String UNLOCK = "unlock";
    private static final String SEAL = "seal";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(LOCK, UNLOCK, SEAL);
    private static final int ALPHABET = 26;
    private static final int MOST_LENGTH = 20;
    private static final int MOST_KEY = 25;
    private static final List<Integer> PRIMES = List.of(5, 7, 11, 13, 17, 19, 23);
    private static final List<Integer> PUBLIC_KEYS = List.of(3, 5, 7, 11, 13, 17);
    private static final long TEXTBOOK_MODULUS = 143;
    private static final long TEXTBOOK_PUBLIC = 7;
    private static final long TEXTBOOK_PRIVATE = 103;
    private static final String FIXED_SHORT = "A";
    private static final String FIXED_WRAP = "XYZ";
    private static final String FIXED_PHRASE = "MILL AT DAWN";

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(SEAL)) {
            return sealCase(rng, round);
        }
        String message;
        int key;
        switch (round) {
            case 0:
                message = FIXED_SHORT;
                key = 1;
                break;
            case 1:
                message = FIXED_WRAP;
                key = 3;
                break;
            case 2:
                message = FIXED_PHRASE;
                key = 13;
                break;
            case 3:
                message = randomMessage(rng);
                key = MOST_KEY;
                break;
            default:
                message = randomMessage(rng);
                key = rng.nextInt(1, MOST_KEY + 1);
                break;
        }
        if (method.equals(LOCK)) {
            return new Case("the message " + quoted(message) + " and key " + key, Plot.of(1, 1),
                    Call.method(LOCK, Call.of(message), Call.of(key)));
        }
        String secret = shift(message, key);
        return new Case("the secret " + quoted(secret) + " and key " + key, Plot.of(1, 1),
                Call.method(UNLOCK, Call.of(secret), Call.of(key)));
    }

    private static Case sealCase(CaseRng rng, int round) {
        long message;
        long key;
        long modulus;
        switch (round) {
            case 0:
                modulus = pickModulus(rng);
                message = rng.nextInt(2, (int) modulus);
                key = 1;
                break;
            case 1:
                modulus = TEXTBOOK_MODULUS;
                message = rng.nextInt(2, (int) modulus);
                key = TEXTBOOK_PUBLIC;
                break;
            case 2: {
                modulus = TEXTBOOK_MODULUS;
                long original = rng.nextInt(2, (int) modulus);
                message = power(original, TEXTBOOK_PUBLIC, modulus);
                key = TEXTBOOK_PRIVATE;
                break;
            }
            default: {
                int p = pickPrime(rng, -1);
                int q = pickPrime(rng, p);
                modulus = (long) p * q;
                int phi = (p - 1) * (q - 1);
                int e = pickPublicKey(rng, phi);
                int d = privateKey(e, phi);
                long original = rng.nextInt(2, (int) modulus);
                if (rng.nextBoolean()) {
                    message = original;
                    key = e;
                } else {
                    message = power(original, e, modulus);
                    key = d;
                }
                break;
            }
        }
        return new Case("the message " + message + ", key " + key + " and modulus " + modulus, Plot.of(1, 1),
                Call.method(SEAL, Call.of(message), Call.of(key), Call.of(modulus)));
    }

    private static long pickModulus(CaseRng rng) {
        int p = pickPrime(rng, -1);
        int q = pickPrime(rng, p);
        return (long) p * q;
    }

    /** A prime from PRIMES that is not the prime other (pass -1 to allow any). */
    private static int pickPrime(CaseRng rng, int other) {
        int prime = PRIMES.get(rng.nextInt(PRIMES.size()));
        while (prime == other) {
            prime = PRIMES.get(rng.nextInt(PRIMES.size()));
        }
        return prime;
    }

    /** A public key from PUBLIC_KEYS that shares no factor with phi (7, 13 and 17 always qualify). */
    private static int pickPublicKey(CaseRng rng, int phi) {
        int[] fits = new int[PUBLIC_KEYS.size()];
        int count = 0;
        for (int i = 0; i < PUBLIC_KEYS.size(); i++) {
            if (gcd(PUBLIC_KEYS.get(i), phi) == 1) {
                fits[count] = PUBLIC_KEYS.get(i);
                count++;
            }
        }
        return fits[rng.nextInt(count)];
    }

    /** The d in 1 to phi - 1 with e * d % phi == 1 (it exists because e and phi share no factor). */
    private static int privateKey(int e, int phi) {
        for (int d = 1; d < phi; d++) {
            if (e * d % phi == 1) {
                return d;
            }
        }
        return 1;
    }

    private static int gcd(int a, int b) {
        int x = a;
        int y = b;
        while (y != 0) {
            int rest = x % y;
            x = y;
            y = rest;
        }
        return x;
    }

    /** 1 to MOST_LENGTH characters: capitals and single spaces, never a space at either end. */
    private static String randomMessage(CaseRng rng) {
        int length = rng.nextInt(1, MOST_LENGTH + 1);
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < length; i++) {
            boolean space = i > 0 && i < length - 1 && out.charAt(i - 1) != ' ' && rng.nextInt(5) == 0;
            out.append(space ? ' ' : (char) ('A' + rng.nextInt(ALPHABET)));
        }
        return out.toString();
    }

    private static String quoted(String text) {
        return "\"" + text + "\"";
    }

    /** Moves each capital letter places on (back when places is negative), wrapping round; other characters stay. */
    private static String shift(String text, int places) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c >= 'A' && c <= 'Z') {
                int moved = ((c - 'A' + places) % ALPHABET + ALPHABET) % ALPHABET;
                out.append((char) ('A' + moved));
            } else {
                out.append(c);
            }
        }
        return out.toString();
    }

    /** message to the power key, remainder on dividing by modulus, taking the remainder after every multiplication. */
    private static long power(long message, long key, long modulus) {
        long result = 1;
        for (long i = 0; i < key; i++) {
            result = result * message % modulus;
        }
        return result;
    }

    /** run.call.expected: the message shifted key places on or back, or message to the power key modulo modulus (a long), as the checks judge. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(LOCK)) {
            return shift(kase.call().args().get(0).stringValue(), kase.call().args().get(1).intValue());
        }
        if (method.equals(UNLOCK)) {
            return shift(kase.call().args().get(0).stringValue(), -kase.call().args().get(1).intValue());
        }
        if (method.equals(SEAL)) {
            return power(kase.call().args().get(0).longValue(), kase.call().args().get(1).longValue(), kase.call().args().get(2).longValue());
        }
        return null;
    }

    /** Shows the lock example of the task: "XYZ" moved 3 places on wraps round to "ABC". */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        String message = "XYZ";
        int key = 3;
        return new Case("the message " + quoted(message) + " and key " + key, Plot.of(1, 1),
                Call.method(LOCK, Call.of(message), Call.of(key)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("lock-right", "Wrong locked message", MillersCipherChecks::lockRight),
                new Check("unlock-right", "Wrong unlocked message", MillersCipherChecks::unlockRight),
                new Check("seal-right", "Wrong sealed number", MillersCipherChecks::sealRight));
    }

    /** lock moves each capital letter key places on; other cases pass here. */
    private static void lockRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(LOCK)) {
            result.pass();
            return;
        }
        String message = state.call().args().get(0).stringValue();
        int key = state.call().args().get(1).intValue();
        text(LOCK, state.returnedString(), shift(message, key), "move each capital letter " + Values.count(key, "place", "places")
                + " on through the alphabet, wrapping from Z round to A, and leave spaces as they are", result);
    }

    /** unlock moves each capital letter key places back; other cases pass here. */
    private static void unlockRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(UNLOCK)) {
            result.pass();
            return;
        }
        String secret = state.call().args().get(0).stringValue();
        int key = state.call().args().get(1).intValue();
        text(UNLOCK, state.returnedString(), shift(secret, -key), "move each capital letter " + Values.count(key, "place", "places")
                + " back through the alphabet, wrapping from A round to Z, and leave spaces as they are", result);
    }

    private static void text(String method, String got, String want, String reason, CheckResult result) {
        if (got == null) {
            result.fail("your " + method + " method returned null; the right answer is " + quoted(want) + ": " + reason);
            return;
        }
        if (got.equals(want)) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + quoted(got) + "; the right answer is " + quoted(want) + ": " + reason);
    }

    /** seal returns message to the power key, remainder on dividing by modulus; other cases pass here. */
    private static void sealRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(SEAL)) {
            result.pass();
            return;
        }
        long message = state.call().args().get(0).longValue();
        long key = state.call().args().get(1).longValue();
        long modulus = state.call().args().get(2).longValue();
        long want = power(message, key, modulus);
        long got = state.returnedLong();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your seal method returned " + got + "; the right answer is " + want + ": start from 1, multiply by the message "
                + Values.count((int) key, "time", "times") + ", and take the remainder on dividing by " + modulus + " after every multiplication");
    }
}
