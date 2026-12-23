public class Strategy {
    public int[] changes(int[] v) {
        int[] diff = new int[________];
        for (int i = 0; i ________ diff.length; i++) {
            diff[i] = v[________] - v[i];
        }
        return diff;
    }
}
