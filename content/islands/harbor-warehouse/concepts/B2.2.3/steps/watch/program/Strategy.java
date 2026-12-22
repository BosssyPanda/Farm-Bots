// A stack is a list where you only touch the top end.
// It is a dynamic data structure: it grows and shrinks.
// Here an array, stack, holds the crates. The array stays 4 long;
// only the stack inside it grows and shrinks. size counts the crates.
int[] stack = new int[4];
int size = 0;
// push puts a crate on top: write at index size, then add 1 to size.
stack[size] = 7;
drone.plant(Crop.WHEAT);
size = size + 1;
drone.moveEast();
stack[size] = 3;
drone.plant(Crop.CORN);
size = size + 1;
drone.moveEast();
// peek reads the top crate and changes nothing. The top is at index size - 1.
drone.watch("peek", stack[size - 1]);
// pop takes the top crate off: take 1 off size, then read at index size.
size = size - 1;
drone.moveWest();
drone.watch("pop", stack[size]);
// Last in, first out (LIFO): crate 3 went in last and came off first.
// isEmpty is true when size is 0.
drone.watch("isEmpty", size == 0);
