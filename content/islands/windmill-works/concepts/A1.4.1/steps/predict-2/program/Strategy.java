public class Strategy {
    public int winRun(int lines) {
        int compiled = 12 * lines;
        int interpreted = 0;
        int run = 0;
        while (compiled >= interpreted) {
            run++;
            compiled = compiled + 2 * lines;
            interpreted = interpreted + 5 * lines;
        }
        return run;
    }
}
