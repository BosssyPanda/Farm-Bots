# Chain of Crates

The crates on the loading chain are linked one to the next. The farm calls a fixed driver, Strategy, which uses your Chain class to build chains and to search them. You write Chain.java. Node.java is given.

A chain is known by its first node, the head. An empty chain is null. Your Chain has 4 public methods, each given the head. Chain.java already holds addFirst, addLast and indexOf. You write the missing lines of remove:

- Node addFirst(Node head, int value): put a new node in front and return the new head. addFirst(null, 4) returns a node holding 4.
- Node addLast(Node head, int value): put a new node at the end and return the head. When the chain was empty, return the new node itself.
- Node remove(Node head, int value): unlink the FIRST node that holds value and return the head. The head changes when the first node is the one removed. When no node holds the value, return the chain unchanged.
- int indexOf(Node head, int value): the position, counting from 0, of the first node that holds value, or -1 when none does.

The driver reads the codes 1, 2 and 3 as addFirst, addLast and remove. After addFirst 1, addFirst 2, addFirst 3 the chain reads 3, 2, 1. The code you start with never unlinks a node, so remove changes nothing. Make remove work.

## Lesson: Linked lists and when to use them (B4.1.2)

### Why here

The loading chain grows and shrinks all day. Crates join at the front and leave from the middle. Bossy wants to know when a chain of nodes beats a plain row of slots.

### Explain

A **linked list** is a row of **nodes** joined by links. Each node holds a value and a **link**, a reference to the next node. The first node is the **head**. The last node's link is null.

There are 3 common kinds:

- A **singly** linked list has one link in each node, to the next node.
- A **doubly** linked list has 2 links, to the next node and back to the previous one.
- A **circular** list has a last node that links back to the first.

Compare a linked list with an array or an ArrayList:

| Job | Linked list | Array |
|---|---|---|
| Insert or delete at the front | One step: change a link | Shift every item |
| Reach item number i | Walk i links | One step |
| Memory | One extra link per item; grows one node at a time | A block of slots, sized ahead |
| Search for a value | Walk the nodes | Walk the slots |

Pick a linked list when you add and remove often, and mostly near the ends or while you are already walking. Pick an array when you jump to item number i often, or need the data packed in order.

### Worked example

```java
// File: Node.java
public class Node {
    public int value;
    public Node next;

    public Node(int value) {
        this.value = value;
    }
}
// File: Example.java
public class Example {
    public static void main(String[] args) {
        Node first = new Node(7);
        first.next = new Node(4);
        first.next.next = new Node(9);
        Node current = first;
        while (current != null) {
            System.out.println(current.value);
            current = current.next;
        }
    }
}
```

Output:

```text
7
4
9
```

### Walk through it

| Step | current | Printed |
|---|---|---|
| start | the node holding 7 | |
| loop 1 | 7, then moves to the node holding 4 | 7 |
| loop 2 | 4, then moves to the node holding 9 | 4 |
| loop 3 | 9, then moves to null | 9 |
| loop test | null, so the loop stops | |

The walk stops when current becomes null: that is the end of the chain. The head variable first still points at the first node, so the chain is not lost.

### Watch out

- Do not move the head itself while you walk. Walk with a second variable such as current.
- Changing a link can lose the rest of the chain. Link the new node to what comes next before you change the old link.
- Check for an empty chain (null) before you read head.value or head.next.
