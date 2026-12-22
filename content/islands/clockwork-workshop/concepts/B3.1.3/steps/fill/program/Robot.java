public class Robot {
    private ________ int built = 0;
    private int serial;
    public Robot() {
        built = built + 1;
        serial = built;
    }
    public ________ int built() {
        return built;
    }
    public static int costOf(int jobs) {
        return jobs * 3;
    }
}
