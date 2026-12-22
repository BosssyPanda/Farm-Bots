public class Strategy {
    // A drive holds capacity GB. A file is saved when it still fits, else it is skipped.
    // filesThatFit counts the saved files.
    public int filesThatFit(int[] sizes, int capacity) {
        int used = 0;
        int saved = 0;
        for (int i = 0; i < sizes.length; i++) {
            if (used + sizes[i] <= ________) {
                used = used + ________;
                saved++;
            }
        }
        return ________;
    }
}
