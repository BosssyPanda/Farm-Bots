public class Strategy {
    public void run(Drone drone, Farm farm) {
        int moves = half(6);
        drone.watch("moves", moves);
        for (int i = 0; i < moves; i++) {
            drone.moveEast();
        }
        drone.plant(Crop.WHEAT);
    }

    public int half(int number) {
        return number / 2;
    }
}
