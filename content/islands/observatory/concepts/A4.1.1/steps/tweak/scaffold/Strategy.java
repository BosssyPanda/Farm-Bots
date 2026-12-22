public class Strategy {
    // countGroups counts the groups in a list. The first value starts the first group.
    // A new group starts when a value is more than maxJump above the value before it.
    public int countGroups(int[] values, int maxJump) {
        int groups = /*<edit>*/0/*</edit>*/;
        for (int i = 1; i < values.length; i++) {
            if (values[i] - values[i - 1] > maxJump) {
                groups++;
            }
        }
        return groups;
    }
}
