public class Strategy {
    // Return a new list: the old history, then every dollars value, then each cents value in whole dollars.
    // The old history must stay as it was. For {5, 7}, {3} and {450, 99} the answer is {5, 7, 3, 4, 0}.
    public int[] load(int[] history, int[] dollars, int[] cents) {
        return history;
    }

    // Return a list as long as the history. Place i holds the total of places 0 up to i. The history must stay as it was.
    // For {5, 7, 3} the answer is {5, 12, 15}.
    public int[] runningTotal(int[] history) {
        return new int[0];
    }
}
