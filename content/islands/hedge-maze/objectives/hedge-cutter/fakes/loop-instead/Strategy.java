public class Strategy {
    // Works the cost out with a loop and a to-do list of pieces. It never calls itself.
    public long cutCost(int length) {
        int[] pieces = new int[64];
        int waiting = 0;
        pieces[waiting] = length;
        waiting = waiting + 1;
        long cost = 0;
        while (waiting > 0) {
            waiting = waiting - 1;
            int piece = pieces[waiting];
            if (piece > 2) {
                cost = cost + piece;
                pieces[waiting] = piece / 2;
                waiting = waiting + 1;
                pieces[waiting] = piece - piece / 2;
                waiting = waiting + 1;
            }
        }
        return cost;
    }

    // Follows only the larger piece down, in a loop.
    public int layers(int length) {
        int count = 0;
        while (length > 2) {
            length = length - length / 2;
            count = count + 1;
        }
        return count;
    }
}
