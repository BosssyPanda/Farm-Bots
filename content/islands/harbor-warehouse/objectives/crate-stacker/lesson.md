# Crate Stacker

The crane works from a list of moves. A number from 1 to 99 is a crate with that label: set it on top of the stack. A 0 means lift the top crate onto the boat. A 0 when the stack is empty does nothing. The farm calls your 2 methods with many different lists, from empty to 12 moves long.

- loaded: return the labels in the order they reached the boat. loaded({5, 8, 0, 3, 0, 0}) is {8, 3, 5}.
- top: return the label on top of the stack after all the moves, or -1 when the stack is empty. top({5, 8, 0}) is 5.

If no crate reaches the boat, loaded returns an empty array. The code you start with already pushes crates and gives top. It never lifts a crate onto the boat, so loaded returns an empty array. Write the pop in loaded.

## Lesson: Stacks: last in, first out (B2.2.3)

### Why here

Crates on a pallet come off in the opposite order they went on: the last one down is the first one up. A harbor crane is a stack, and Bossy wants you to build one in code.

### Explain

A **stack** is a list where you only touch one end, the top. The last item put in is the first one taken out. This rule is called **LIFO**: last in, first out.

A stack has 4 basic actions:

- **push** puts a new item on top.
- **pop** removes the top item and gives it back.
- **peek** looks at the top item without removing it.
- **isEmpty** says whether the stack holds nothing.

You can build a stack from an array and one number. The array holds the items. The number, often called **size**, counts how many items are on the stack. The top item sits at index size - 1.

- push: write the item at index size, then add 1 to size.
- pop: take 1 off size, then read the item at index size.
- peek: read index size - 1 and change nothing.
- isEmpty: size is 0.

Push, pop and peek only touch the top. They take the same short time however many crates the stack holds. An array stack has a fixed length. Pushing onto a full array crashes the program. The array keeps all its slots in memory, even when the stack holds 1 crate.

Never pop or peek when the stack is empty. Check isEmpty first.

Stacks are used for the undo button, the back button in a browser, matching brackets in code, and the call stack, which remembers where each method must return to.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        String word = "barn";
        char[] stack = new char[word.length()];
        int size = 0;
        for (int i = 0; i < word.length(); i++) {
            stack[size] = word.charAt(i);
            size = size + 1;
        }
        System.out.println("pushed " + size + " letters");
        System.out.println("peek: " + stack[size - 1]);
        String reversed = "";
        while (size > 0) {
            size = size - 1;
            reversed = reversed + stack[size];
        }
        System.out.println("popped: " + reversed);
        System.out.println("empty: " + (size == 0));
    }
}
```

Output:

```text
pushed 4 letters
peek: n
popped: nrab
empty: true
```

### Walk through it

| Step | size after | Stack, bottom to top | Note |
|---|---|---|---|
| push b | 1 | b | |
| push a | 2 | b a | |
| push r | 3 | b a r | |
| push n | 4 | b a r n | peek reads index 3: n |
| pop | 3 | b a r | gives n |
| pop | 2 | b a | gives r |
| pop | 1 | b | gives a |
| pop | 0 | | gives b; the stack is empty |

The letters went in as b, a, r, n and came out as n, r, a, b. A stack reverses the order, which is why it can reverse a word.

### Watch out

- Pop takes 1 off size first and reads second. Push does it the other way round: write first, add 1 second.
- Popping an empty stack makes size negative and crashes the program. Test size > 0 before you pop.
- The top of the stack is at index size - 1, not at index size. Index size is the next free place.
