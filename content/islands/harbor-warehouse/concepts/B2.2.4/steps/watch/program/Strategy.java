// A queue is a list where boats join at the back and leave at the front.
// It is a dynamic data structure: it grows and shrinks.
// An array, queue, holds the boats. The array stays 4 long; only the queue changes.
// head is the index of the front boat. tail is the index where the next boat is written.
int[] queue = new int[4];
int head = 0;
int tail = 0;
// enqueue adds a boat at the back: write at index tail, then add 1 to tail.
queue[tail] = 7;
drone.plant(Crop.WHEAT);
tail = tail + 1;
drone.moveEast();
queue[tail] = 3;
drone.plant(Crop.CORN);
tail = tail + 1;
drone.moveEast();
// front reads the front boat and changes nothing.
drone.watch("front", queue[head]);
// dequeue serves the front boat: read at index head, then add 1 to head.
drone.watch("served", queue[head]);
head = head + 1;
// First in, first out (FIFO): boat 7 joined first and is dequeued first.
// isEmpty is true when head equals tail.
// != means not equal. head != tail is true while a boat waits.
drone.watch("isEmpty", head == tail);
