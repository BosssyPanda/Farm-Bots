public class Strategy {
    public void run(Drone drone, Farm farm) {
        Patch a = new WheatPatch();
        Patch b = new PumpkinPatch();
        a.sow(drone);
        b.sow(drone);
    }
}
