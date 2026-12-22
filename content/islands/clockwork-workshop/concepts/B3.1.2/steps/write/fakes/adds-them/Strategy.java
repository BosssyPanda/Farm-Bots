public class Strategy {
    public int test(int teeth, int times) {
        Gear gear = new Gear(teeth);
        gear.turn(times);
        return gear.teethPassed();
    }
}
