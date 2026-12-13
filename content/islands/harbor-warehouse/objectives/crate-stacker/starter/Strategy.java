public class Strategy {
    // Return the labels in the order they reached the boat. A number from 1 to 99 sets a crate on the stack; a 0 lifts the top crate onto the boat.
    // A 0 on an empty stack does nothing. loaded({5, 8, 0, 3, 0, 0}) is {8, 3, 5}.
    public int[] loaded(int[] moves) {
        return new int[0];
    }

    // Return the label on top of the stack after all the moves, or -1 when the stack is empty.
    // top({5, 8, 0}) is 5.
    public int top(int[] moves) {
        return -1;
    }
}
