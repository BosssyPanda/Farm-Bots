public class Strategy {
    public int ones(int code) {
        return code - code / 10 * 10;
    }

    public int tens(int code) {
        return code % 100 / 10;
    }

    public int thousands(int code) {
        return (code - code % 1000) / 1000;
    }
}
