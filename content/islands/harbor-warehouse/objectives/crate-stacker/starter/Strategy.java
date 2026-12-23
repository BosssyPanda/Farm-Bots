public class Strategy {
    // Return the labels in the order they reached the boat. A number from 1 to 99 sets a crate on the stack; a 0 lifts the top crate onto the boat.
    // A 0 on an empty stack does nothing. loaded({5, 8, 0, 3, 0, 0}) is {8, 3, 5}.
    // The stack, the loop and the push are written for you, the same way top below does them. You write the pop.
    public int[] loaded(int[] moves) {
        int[] stack = new int[moves.length];
        int size = 0;
        int[] boat = new int[moves.length];
        int count = 0;
        for (int i = 0; i < moves.length; i++) {
            if (moves[i] == 0) {
                // Write here, in this order:
                // 1. only when size is above 0 (the stack holds a crate):
                // 2. take 1 off size
                // 3. copy stack[size] into boat[count]
                // 4. add 1 to count
                
            } else {
                stack[size] = moves[i];
                size = size + 1;
            }
        }
        int[] result = new int[count];
        for (int i = 0; i < count; i++) {
            result[i] = boat[i];
        }
        return result;
    }

    // Return the label on top of the stack after all the moves, or -1 when the stack is empty.
    // top({5, 8, 0}) is 5.
    public int top(int[] moves) {
        int[] stack = new int[moves.length];
        int size = 0;
        for (int i = 0; i < moves.length; i++) {
            if (moves[i] == 0) {
                if (size > 0) {
                    size = size - 1;
                }
            } else {
                stack[size] = moves[i];
                size = size + 1;
            }
        }
        if (size == 0) {
            return -1;
        }
        return stack[size - 1];
    }
}
