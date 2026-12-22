public class Robot {
    private static int built = 0;
    private int serial;
    public Robot() {
        built = built + 1;
        serial = /*<edit>*/built/*</edit>*/;
    }
    public int serial() {
        return serial;
    }
}
