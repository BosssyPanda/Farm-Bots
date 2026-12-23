public class Strategy {
    public int inOrder(int[] arrived) {
        int count = 0;
        while (count < arrived.length) {
            if (arrived[count] != count) {
                return count;
            }
            count++;
        }
        return count;
    }
}
