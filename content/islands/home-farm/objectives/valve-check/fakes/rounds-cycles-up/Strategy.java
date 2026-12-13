public class Strategy {
    public int remainder(int tick) {
        return tick % 5;
    }

    public int cycles(int tick) {
        return (tick + 4) / 5;
    }

    public boolean isEven(int tick) {
        return tick % 2 == 0;
    }
}
