public class Robot {
    private static int built = 0;
    private int serial;
    public Robot() {
        //<edit>
        serial = built;
        built = built + 1;
        //</edit>
    }
    public int serial() {
        return serial;
    }
    public static int built() {
        return built;
    }
}
