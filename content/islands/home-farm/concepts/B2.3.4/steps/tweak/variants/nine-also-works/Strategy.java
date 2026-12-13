public class Strategy {
    public void run(Drone drone, Farm farm) {
        int moves = half(/*<edit>*/9/*</edit>*/);
        for (int i = 0; i < moves; i++) {
            drone.moveEast();
        }
        drone.plant(Crop.CORN);
    }

    public int half(int number) {
        return number / 2;
    }
}
