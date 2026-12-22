public class Strategy {
    public void run(Drone drone, Farm farm) {
        new WheatPatch().sow(drone);
        new PumpkinPatch().sow(drone);
    }
}
