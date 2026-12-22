public class Strategy {
    public void run(Drone drone, Farm farm) {
        int moves = shift(1) + shift(2);
        drone.watch("moves", moves);
        for (int i = 0; i < moves; i++) {
            drone.moveEast();
        }
        drone.plant(Crop.CARROT);
    }

    public int shift(int number) {
        return number + 2;
    }
}
