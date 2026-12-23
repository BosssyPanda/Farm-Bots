public class Strategy {
    public int waiters(int[] wants, int resource) {
        int contenders = 0;
        for (int i = 0; i < wants.length; i++) {
            if (wants[i] ________ resource) {
                contenders++;
            }
        }
        if (contenders > 0) {
            return contenders - ________;
        }
        return 0;
    }
}
