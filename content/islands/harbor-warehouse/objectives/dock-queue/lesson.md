# Dock Queue

Boats wait at the dock in a line. The farm gives your methods a list of events. A number from 1 to 99 is a boat with that id joining the back of the queue. A 0 means the dock serves the boat at the front. A 0 when the queue is empty does nothing. Lists are from empty to 12 events long.

- served: return the ids in the order they were served. served({5, 8, 0, 3, 0, 0}) is {5, 8, 3}.
- nextUp: return the id at the front after all the events, or -1 when the queue is empty. nextUp({5, 8, 0}) is 8.

If no boat is served, served returns an empty array. The code you start with already joins boats to the queue and gives nextUp. It never serves a boat, so served returns an empty array. Write the serving in served.

## Lesson: Queues: first in, first out (B2.2.4)

### Why here

A harbor serves boats in the order they arrive. The boat that has waited longest goes first. That is a queue, and Bossy wants you to build one in code.

### Explain

A **queue** is a list where items join at one end, the back, and leave from the other end, the front. The first item in is the first item out. This rule is called **FIFO**: first in, first out.

A queue has 4 basic actions:

- **enqueue** adds a new item at the back.
- **dequeue** removes the item at the front and gives it back.
- **front** looks at the front item without removing it.
- **isEmpty** says whether the queue holds nothing.

You can build a queue from an array and 2 index numbers:

- **head** is the index of the front item.
- **tail** is the index where the next new item will be written.

Enqueue writes at tail, then adds 1 to tail. Dequeue reads at head, then adds 1 to head. The queue is empty when head equals tail. The number of items waiting is tail - head.

Enqueue and dequeue only move 1 index. They take the same short time however long the queue is. Shifting every item down after each dequeue would be slower.

Head and tail only move forward, so the array fills up. A **circular queue** fixes this: when an index reaches the end of the array, it wraps round to index 0, so the array is used again.

Queues are used for print jobs, players taking turns, and tasks waiting for a processor.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] queue = new int[5];
        int head = 0;
        int tail = 0;
        queue[tail] = 7;
        tail = tail + 1;
        queue[tail] = 3;
        tail = tail + 1;
        queue[tail] = 9;
        tail = tail + 1;
        System.out.println("waiting: " + (tail - head));
        System.out.println("front: " + queue[head]);
        head = head + 1;
        System.out.println("front now: " + queue[head]);
        head = head + 1;
        head = head + 1;
        System.out.println("empty: " + (head == tail));
    }
}
```

Output:

```text
waiting: 3
front: 7
front now: 3
empty: true
```

### Walk through it

Customers hold tickets 7, 3 and 9 and are served in that order.

| Step | head | tail | Front item | Note |
|---|---|---|---|---|
| start | 0 | 0 | none | head equals tail: empty |
| enqueue 7, 3, 9 | 0 | 3 | 7 | 3 waiting |
| serve ticket 7 | 1 | 3 | 3 | |
| serve 3, then 9 | 3 | 3 | none | head equals tail: empty |

Tickets 7, 3 and 9 went in and came out in the same order. The array still holds the old numbers. They are ignored because they sit before head.

### Watch out

- Dequeue only when the queue is not empty, which means head is not equal to tail.
- The front is at head, not at index 0, unless you shift every item down after each dequeue.
- Do not add 1 to tail when you dequeue, and do not add 1 to head when you enqueue. Each index has one job.
