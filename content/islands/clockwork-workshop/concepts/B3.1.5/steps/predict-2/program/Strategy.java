public class Strategy {
    public int test() {
        Dial dial = new Dial();
        dial.set(20);
        int high = dial.get();
        dial.set(-5);
        return high + dial.get();
    }
}
