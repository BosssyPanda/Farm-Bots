public class Strategy {
    // timeSaved returns how many units compiling saves over interpreting.
    // The compiler translates once. The interpreter translates again on every run.
    public int timeSaved(int lines, int runs) {
        int compiled = ________ * lines + runs * lines;
        int interpreted = ________ * lines * runs;
        return interpreted ________ compiled;
    }
}
