public class Robot {
    private static int built = 0;  // static variable: 1 copy for the class
    private int serial;            // instance variable: 1 copy for each robot
    public Robot() {
        built = built + 1;
        serial = built;
    }
    public int serial() {        // instance method (not static): call it on 1 object, as a.serial()
        return serial;
    }
    public static int built() {    // static method: call it on the class, as Robot.built()
        return built;
    }
}
