public class Strategy {
    public int test() {
        Gear gear = new Gear();
        gear.turn(2);
        gear.turn(3);
        return gear.getTurns();
    }
}
