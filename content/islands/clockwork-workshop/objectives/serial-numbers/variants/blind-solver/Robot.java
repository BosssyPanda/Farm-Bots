public class Robot {
    private static int built = 0;
    private int serial;
    private int charge;

    public Robot(int charge) {
        built = built + 1;
        serial = built;
        this.charge = charge;
    }

    public int serial() {
        return serial;
    }

    public int charge() {
        return charge;
    }

    public void work(int cost) {
        charge = charge - cost;
        if (charge < 0) {
            charge = 0;
        }
    }

    public static int built() {
        return built;
    }

    public static int costOf(int jobs) {
        return jobs * 3;
    }
}
