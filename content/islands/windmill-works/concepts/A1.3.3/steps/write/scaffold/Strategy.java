public class Strategy {
    public int[] priorityOrder(int[] priority) {
        int[] order = new int[priority.length];
        boolean[] used = new boolean[priority.length];
        for (int place = 0; place < priority.length; place++) {
            int best = -1;
            for (int i = 0; i < priority.length; i++) {
                //<edit>
                // Write the if block: make best the unused process
                // with the highest priority. Ties keep the lower index.
                //</edit>
            }
            used[best] = true;
            order[place] = best;
        }
        return order;
    }
}
