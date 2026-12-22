public class Strategy {
    // contenders returns how many tasks need resource. wants[i] is the resource task i needs.
    // Tasks that need the same resource are in contention.
    public int contenders(int[] wants, int resource) {
        int count = /*<edit>*/1/*</edit>*/;
        for (int i = 0; i < wants.length; i++) {
            if (wants[i] == resource) {
                count++;
            }
        }
        return count;
    }
}
