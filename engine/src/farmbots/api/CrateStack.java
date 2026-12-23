package farmbots.api;

/**
 * Your farm's Crate Stacker: crates come on a belt ({@link Farm#belt()}); you push them on the stack and the last one in is
 * the first one out. A crate you pop goes to the truck, which wants crate 1, then 2, then 3 and so on and pays 4 coins for
 * each crate that comes in its turn. A crate out of turn pays nothing and is gone.
 */
public interface CrateStack {
    /** Puts a crate on top of the stack. Costs 1 tick. */
    void push(int crate);

    /** Takes the top crate off the stack and hands it to the truck; throws IllegalStateException when the stack is empty. Costs 1 tick. */
    int pop();

    /** The top crate, without taking it. Throws IllegalStateException when the stack is empty. Costs no ticks. */
    int peek();

    /** Whether the stack is empty. Costs no ticks. */
    boolean isEmpty();
}
