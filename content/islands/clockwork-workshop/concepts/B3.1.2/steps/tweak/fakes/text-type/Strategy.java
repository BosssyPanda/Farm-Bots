public class Strategy {
    public int count(int times) {
        Gear gear = new Gear();
        gear.turn(times);
        return gear.getTurns();
    }
}
