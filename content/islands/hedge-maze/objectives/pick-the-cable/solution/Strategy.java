public class Strategy {
    // A signal loses lossPerUnit strength for every unit of distance and never drops below 0.
    // Return the strength left after distance units. For strength 10, loss 3 and distance 2 it is 4.
    public int signalLeft(int strength, int lossPerUnit, int distance) {
        // Write 4 lines: left is the strength minus the loss for every unit, an if that sets left to 0
        // when it is below 0, then return left. Change the next line when you are done.
        int left = strength - lossPerUnit * distance;
        if (left < 0) {
            left = 0;
        }
        return left;
    }

    // A cable carries a signal up to range units. A repeater renews it for another range units.
    // Return how many repeaters distance units need. For distance 250 and range 100 it is 2.
    public int repeatersNeeded(int distance, int range) {
        int repeaters = 0;
        int covered = range;
        // Write the while loop (3 lines): while covered is less than distance,
        // add 1 repeater and add range to covered.
        while (covered < distance) {
            repeaters++;
            covered = covered + range;
        }
        return repeaters;
    }

    // media[m][j] rates medium m on factor j. weights[j] says how much factor j matters.
    // A medium's total is the sum of weights[j] * media[m][j]. Return the medium with the highest total.
    // On a tie return the lower number. For {{5, 2, 4}, {2, 4, 1}} and weights {3, 1, 2} it is 0.
    public int bestMedium(int[][] media, int[] weights) {
        int best = 0;
        int bestTotal = -1;
        for (int m = 0; m < media.length; m++) {
            // Write the if block (3 lines): when the score of medium m is more than bestTotal,
            // best becomes m and bestTotal becomes that score. The method score is written for you below.
            if (score(media[m], weights) > bestTotal) {
                best = m;
                bestTotal = score(media[m], weights);
            }
        }
        return best;
    }

    // The weighted total of 1 medium: the sum of weights[j] * medium[j].
    private int score(int[] medium, int[] weights) {
        int total = 0;
        for (int j = 0; j < medium.length; j++) {
            total = total + medium[j] * weights[j];
        }
        return total;
    }
}
