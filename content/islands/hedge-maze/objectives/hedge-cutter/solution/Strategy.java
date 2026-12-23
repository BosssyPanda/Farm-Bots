public class Strategy {
    // Both methods have to call themselves, once for each piece.
    // Return the total cost in coins. Length 2 or less costs 0. A longer hedge costs length for the first cut,
    // then both pieces (length / 2 and length - length / 2) are trimmed the same way. cutCost(5) is 8.
    public long cutCost(int length) {
        if (length <= 2) {
            return 0;
        }
        return length + cutCost(length / 2) + cutCost(length - length / 2);
    }

    // Return how many rounds of cutting the longest chain of pieces goes through. 0 for length 2 or less;
    // otherwise 1 more than the larger of the two pieces' layers. layers(5) is 2.
    public int layers(int length) {
        if (length <= 2) {
            return 0;
        }
        int left = layers(length / 2);
        int right = layers(length - length / 2);
        if (left > right) {
            return 1 + left;
        }
        return 1 + right;
    }
}
