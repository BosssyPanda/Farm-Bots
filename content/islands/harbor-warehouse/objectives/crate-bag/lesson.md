# Crate Bag

The warehouse keeps loose crates in a bag. The bag is an idea with four operations, and you build the class that does them. The farm calls a fixed driver, Strategy, which makes one new CrateBag and runs a list of operations on it. You change only CrateBag.java.

Labels are whole numbers from 1 to 99. The CrateBag class needs these four public methods:

- void add(int label): put one crate with this label in the bag.
- boolean remove(int label): take ONE crate with this label out of the bag. Return true if there was one, false if not. remove(5) on a bag with no 5 returns false.
- int count(int label): how many crates in the bag carry this label. After add(5) twice, count(5) is 2.
- int size(): how many crates are in the bag. A new bag has size 0.

How the bag stores its crates is up to you. The driver only calls the four methods. The starter does nothing: add forgets every crate, so the answers are wrong. Choose how to store the crates and make the four operations true.

## Lesson: Abstract data types (B4.1.1)

### Why here

A warehouse bag holds crates, and the clerks only care what they can do with it: put in, take out, count. They do not care how it is packed. Bossy wants your bag to work the same for any clerk.

### Explain

An **abstract data type (ADT)** describes what data a thing holds and which operations it offers. It does not say how the data is stored. The list of operations is its whole description.

The code that uses an ADT, here the driver, calls only those operations. It never sees the inside. That means you can change the inside at any time and the driver still works.

Familiar ADTs are the **stack**, the **queue**, the **list**, the **set** and the **map**. Each one is a promise about operations.

A **data structure** is one real way to build an ADT. An ADT is the idea. A data structure is the code. A bag can be built on a list of labels, or on a table that counts each label. Both give the same answers to the same operations.

Keep the stored data in **private** variables, so nothing outside the class can reach in and break it.

### Worked example

```java
// File: Tally.java
public class Tally {
    private int total;

    public void add(int amount) {
        total = total + amount;
    }

    public int total() {
        return total;
    }
}
// File: Example.java
public class Example {
    public static void main(String[] args) {
        Tally tally = new Tally();
        tally.add(5);
        System.out.println(tally.total());
        tally.add(3);
        System.out.println(tally.total());
        tally.add(4);
        System.out.println(tally.total());
    }
}
```

Output:

```text
5
8
12
```

### Walk through it

| Call | Inside Tally (total) | Printed |
|---|---|---|
| new Tally() | 0 | |
| add(5) | 5 | |
| total() | 5 | 5 |
| add(3) | 8 | |
| total() | 8 | 8 |
| add(4) | 12 | |
| total() | 12 | 12 |

Tally is an ADT with two operations: add and total. Example uses only those two. Tally could keep a list of every amount instead of one number, and Example would not change.

### Watch out

- Do not describe an ADT by its variables. Describe it by its operations.
- Keep the variables private. If outside code can change them, the ADT can no longer promise anything.
- On an ArrayList of Integer, remove(label) with an int removes by position. Use indexOf to find the position first.
