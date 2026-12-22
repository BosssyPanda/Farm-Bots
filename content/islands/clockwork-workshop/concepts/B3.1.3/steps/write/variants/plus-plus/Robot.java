public class Robot {
    private static int built = 0;
    private int serial;
    public Robot() {
        //<edit>
        built++;
        serial = built;
        //</edit>
    }
    public int serial() {
        return serial;
    }
    public static int built() {
        return built;
    }
}
