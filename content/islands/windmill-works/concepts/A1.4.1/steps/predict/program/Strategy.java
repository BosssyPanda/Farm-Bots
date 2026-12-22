public class Strategy {
    // compiledTime returns the units that a compiled program needs.
    // The compiler translates each line once for 3 units. Then each run costs 1 unit per line.
    public int compiledTime(int lines, int runs) {
        int translate = 3 * lines;
        int execute = runs * lines;
        return translate + execute;
    }
}
