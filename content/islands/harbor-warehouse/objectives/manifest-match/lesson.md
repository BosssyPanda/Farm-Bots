# Manifest Match

2 docks each hold a manifest: a list of crate labels. A label can be listed more than once, but the warehouse counts each different label once. Labels are numbers from 1 to 12, and each list has 0 to 10 of them. The farm calls all 4 methods with 2 lists, first and second.

- shared: how many different labels are in both lists. shared({1, 2, 2, 3}, {2, 3, 3, 4}) is 2.
- either: how many different labels are in at least one list. either({1, 2, 2, 3}, {2, 3, 3, 4}) is 4.
- onlyFirst: how many different labels are in first but not in second. onlyFirst({1, 2, 2, 3}, {2, 3, 3, 4}) is 1.
- covers: true when every label in second is also in first. covers({1, 2, 3}, {3, 3, 1}) is true. An empty second list is covered.

The code you start with already holds shared, either and covers. onlyFirst returns 0 every time. Write the end of onlyFirst.

## Lesson: Sets (B4.1.5)

### Why here

A manifest lists the same crate twice when 2 clerks both write it down. To count crates you need each label once. A set does that for you.

### Explain

A **set** is a collection that holds each value once and keeps no fixed order. Add a value that is already there and nothing changes.

4 ideas compare 2 sets, A and B. Take A = {1, 2, 3} and B = {3, 4}.

- **Union** is every value in A or B or both: {1, 2, 3, 4}.
- **Intersection** is every value in both A and B: {3}.
- **Difference** (A minus B) is every value in A that is not in B: {1, 2}.
- **Subset**: A is a subset of B when every value of A is also in B. Here A is not a subset of B. B is a **superset** of A when A is a subset of B.

An empty set is a subset of every set.

Java's HashSet is a set. Write `HashSet<Integer>` with `import java.util.HashSet;` at the top. 4 methods do most of the work:

- add(x) puts x in the set, once.
- contains(x) says whether x is in the set.
- remove(x) takes x out.
- size() says how many different values are in the set.

A set is the right tool for "have I seen this before?". Ask contains, and add the value if it is new.

### Worked example

```java
import java.util.HashSet;

public class Example {
    public static void main(String[] args) {
        String[] north = {"corn", "wheat", "corn", "beet"};
        String[] south = {"beet", "kale", "kale", "corn"};
        HashSet<String> northSet = new HashSet<String>();
        HashSet<String> southSet = new HashSet<String>();
        for (int i = 0; i < north.length; i++) {
            northSet.add(north[i]);
        }
        for (int i = 0; i < south.length; i++) {
            southSet.add(south[i]);
        }
        System.out.println("north: " + northSet.size() + " kinds");
        System.out.println("south: " + southSet.size() + " kinds");
        System.out.println("north has kale: " + northSet.contains("kale"));
        northSet.retainAll(southSet);
        System.out.println("shared: " + northSet.size());
        System.out.println("south covers shared: " + southSet.containsAll(northSet));
    }
}
```

Output:

```text
north: 3 kinds
south: 3 kinds
north has kale: false
shared: 2
south covers shared: true
```

### Walk through it

| Line | northSet | southSet | Printed |
|---|---|---|---|
| after both loops | corn, wheat, beet | beet, kale, corn | |
| size() calls | | | north: 3 kinds, south: 3 kinds |
| contains("kale") | | | false |
| retainAll(southSet) | corn, beet | beet, kale, corn | |
| size() | | | shared: 2 |
| containsAll | | | true |

The north list has 4 entries but only 3 kinds, because corn is listed twice. retainAll keeps only the values that are in both sets, which is the intersection. The set has no fixed order, so the example prints counts and answers, not the set itself.

### Watch out

- A list is not a set. Its length counts repeats; the set's size() does not.
- retainAll, addAll and removeAll change the set they are called on. Make a copy first with new HashSet<Integer>(other) if you still need the original.
- Do not rely on the order of a HashSet. Count and test it; do not print it and expect a pattern.
