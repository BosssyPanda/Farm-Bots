# Pigeonhole Prices

The market stalls are numbered buckets, and the price list is a table. The farm calls 2 methods.

- bucket: the bucket a label goes in. Add up the character codes of the label's letters, then take the remainder on dividing by buckets. bucket("AB", 8) is 3, because 65 + 66 = 131 and 131 % 8 is 3. A label is 1 to 8 capital letters; buckets is 2 to 16.
- orderTotal: names[i] costs prices[i]. The order lists 0 to 12 names, and a name can repeat. Return the total price, counting a name each time it is ordered. A name that is not on the price list costs 0. orderTotal({"CORN", "BEAN"}, {5, 8}, {"CORN", "KALE", "CORN"}) is 10.

Names on the price list are all different. The code you start with returns 0 for both methods.

## Lesson: Hash tables (B4.1.6)

### Why here

Finding a price by reading down the whole list is slow when the list is long. A hash table jumps straight to the right place, like a stall number on a ticket.

### Explain

A **hash function** turns a key, such as a name, into a number. A simple one adds up the character codes of the letters and takes the remainder on dividing by the number of buckets. The remainder is always from 0 to buckets - 1, so it always names a real bucket.

A **hash table** is an array of buckets. It stores each key in the bucket its hash function names. To find a key, hash it and look in that one bucket. That takes about one step, however many keys are stored.

2 keys can land in the same bucket. This is a **collision**. "AB" and "BA" have the same letters, so they add up to the same number and always collide. 2 ways to handle it:

- **Chaining**: each bucket keeps a short list of the keys that landed there.
- **Open addressing**: a key that finds its bucket taken steps on to the next free bucket.

The **load factor** is the number of items divided by the number of buckets. A table with 6 items in 8 buckets has a load factor of 0.75. As it nears 1 or more, collisions grow and lookups slow down, so a full table is rebuilt with more buckets.

Java's HashMap and HashSet are hash tables. A **HashMap** maps a key to a value:

- put(key, value) stores a value under a key.
- get(key) returns the value, or null when the key is missing.
- containsKey(key) says whether the key is stored.

Write `HashMap<String, Integer>` with `import java.util.HashMap;` at the top. A HashMap has no fixed order, so look keys up by name; do not loop over it and expect a pattern.

### Worked example

```java
import java.util.HashMap;

public class Example {
    public static void main(String[] args) {
        String[] picked = {"corn", "kale", "corn", "beet", "corn", "kale"};
        HashMap<String, Integer> counts = new HashMap<String, Integer>();
        for (int i = 0; i < picked.length; i++) {
            String crop = picked[i];
            if (counts.containsKey(crop)) {
                counts.put(crop, counts.get(crop) + 1);
            } else {
                counts.put(crop, 1);
            }
        }
        System.out.println("corn: " + counts.get("corn"));
        System.out.println("kale: " + counts.get("kale"));
        System.out.println("beet: " + counts.get("beet"));
        System.out.println("leek: " + counts.containsKey("leek"));
        System.out.println("kinds: " + counts.size());
    }
}
```

Output:

```text
corn: 3
kale: 2
beet: 1
leek: false
kinds: 3
```

### Walk through it

| crop | containsKey? | Action | Count stored |
|---|---|---|---|
| corn | no | put 1 | corn 1 |
| kale | no | put 1 | kale 1 |
| corn | yes | put get + 1 | corn 2 |
| beet | no | put 1 | beet 1 |
| corn | yes | put get + 1 | corn 3 |
| kale | yes | put get + 1 | kale 2 |

Each lookup goes straight to one key. The program never scans the earlier crops. "leek" was never stored, so containsKey says false.

### Watch out

- get returns null for a missing key. Adding null to a total crashes the program. Test containsKey first, or test the result against null.
- 2 keys in the same bucket is normal, not a bug. The table must keep both.
- A HashMap does not keep its keys in the order you added them. Never depend on that order.
