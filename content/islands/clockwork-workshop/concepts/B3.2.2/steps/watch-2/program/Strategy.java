public class Strategy {
    public void run(Drone drone, Farm farm) {
        Planter[] line = {new CornPlanter(), new Planter(),
                new CarrotPlanter(), new CornPlanter()};
        for (int i = 0; i < line.length; i++) {
            drone.watch("slot", i);
            line[i].put(drone);
        }
    }
}
