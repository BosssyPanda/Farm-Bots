public class Strategy {
    public int ones(int code) {
        return code % 10;
    }

    public int tens(int code) {
        return (code / 100) % 10;
    }

    public int thousands(int code) {
        return code / 1000;
    }
}
