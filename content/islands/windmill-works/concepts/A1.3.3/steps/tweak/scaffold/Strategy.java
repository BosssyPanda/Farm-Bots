public class Strategy {
    public int[] priorityOrder(int[] priority) {
        int[] order = new int[priority.length];
        // used[i] is true once process i has a place in the order.
        boolean[] used = new boolean[priority.length];
        for (int place = 0; place < priority.length; place++) {
            int best = -1;
            // ! means not, && means and, || means or. best == -1 means none yet.
            for (int i = 0; i < priority.length; i++) {
                if (!used[i] && (best == -1 || priority[i] /*<edit>*/>=/*</edit>*/ priority[best])) {
                    best = i;
                }
            }
            used[best] = true;
            order[place] = best;
        }
        return order;
    }
}
