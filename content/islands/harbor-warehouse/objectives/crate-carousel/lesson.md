# Crate Carousel

Crates ride round and round on a carousel at the dock, and a crate can join or leave at any point. You build the ring in Ring.java. The driver, Strategy, keeps the current crate in a variable called current. DNode.java is given: each node has a value, a next link and a prev link.

An empty ring is null. Your Ring needs 3 public methods:

- DNode insertAfter(DNode current, int value): make a new node. When current is null, the new node is alone and both of its links point to itself. Otherwise it goes between current and current.next. Return the new node.
- DNode remove(DNode current): unlink current and return the node that was after it. When current was the only node, or is null, return null.
- DNode step(DNode current, int steps): move that many nodes forward along next when steps is positive, or backward along prev when it is negative. When steps is 0 or current is null, return current.

The driver runs the operations 1 insert, 2 remove and 3 step, then reads the ring from the final current node: first the values going forward, then the values going backward. After inserting 4, 6 and 9 the current node is 9, which reads forward 9, 4, 6 and backward 9, 6, 4. The code you start with makes lonely nodes with no links, so most rings come out wrong. Link them up.

## Lesson: Singly, doubly and circular lists (B4.1.3)

### Why here

A carousel never ends and a crate can come off anywhere. A plain chain cannot go backward and has an end. Bossy needs a ring that goes both ways.

### Explain

In a **singly linked list** each node has one link, to the next node. You can only walk forward.

In a **doubly linked list** each node has 2 links: **next** and **prev** (the previous node). You can walk both ways. You can also remove a node without hunting for the one before it, because the node knows its neighbour.

In a **circular list** the last node links back to the first, so there is no end. It suits turns, carousels and playlists, where the thing repeats.

To **insert** a node, make it, then fix every link that touches it. In a doubly linked ring that is 4 links: the new node's next and prev, and the old neighbours' links to it.

Before: A and C are neighbours. After inserting B between them: A.next is B, B.prev is A, B.next is C, C.prev is B.

To **delete** a node, make its 2 neighbours point at each other. The deleted node is then left out.

To **traverse** or **search**, start at a node and follow the links, one node at a time. In a circular list, stop after a known count, or when you are back where you started.

### Worked example

```java
// File: Node.java
public class Node {
    public String name;
    public Node next;

    public Node(String name) {
        this.name = name;
    }
}
// File: Example.java
public class Example {
    public static void main(String[] args) {
        Node red = new Node("red");
        Node green = new Node("green");
        Node blue = new Node("blue");
        red.next = green;
        green.next = blue;
        blue.next = red;
        Node light = red;
        for (int i = 0; i < 5; i++) {
            System.out.println(light.name);
            light = light.next;
        }
    }
}
```

Output:

```text
red
green
blue
red
green
```

### Walk through it

| i | light before | Printed | light after |
|---|---|---|---|
| 0 | red | red | green |
| 1 | green | green | blue |
| 2 | blue | blue | red |
| 3 | red | red | green |
| 4 | green | green | blue |

The last node, blue, links back to red. So the walk never reaches null. It wraps round, and the loop count decides when to stop.

### Watch out

- Fix the links in a safe order. Do not overwrite a link that you still need to read.
- A ring of one node must point both of its links at itself. A null link breaks every walk.
- When you delete the node you are standing on, return its neighbour so the caller does not hold a node that has left the ring.
