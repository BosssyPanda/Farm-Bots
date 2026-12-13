public class Strategy {
    // For each point, return the index of the nearest centre (smallest difference, ignoring the sign).
    // When two centres are equally near, the lower index wins. assign({1, 9, 5}, {0, 10}) is {0, 1, 0}.
    public int[] assign(int[] points, int[] centres) {
        return new int[0];
    }

    // groups[i] says which group point i is in. Return the new centre of each group 0 to k - 1:
    // the sum of its points divided by how many there are, as a whole number. update({1, 9, 5}, {0, 1, 0}, 2) is {3, 9}.
    public int[] update(int[] points, int[] groups, int k) {
        return new int[0];
    }
}
