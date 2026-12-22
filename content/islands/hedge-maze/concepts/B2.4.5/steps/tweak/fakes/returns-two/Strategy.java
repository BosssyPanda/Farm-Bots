public class Strategy {
    public void run(Drone drone, Farm farm) {
        int moves = sumTo(3);
        for (int i = 0; i < moves; i++) {
            drone.moveEast();
        }
        drone.plant(Crop.CORN);
    }

    public int sumTo(int n) {
        if (n == 0) {
            return /*<edit>*/2/*</edit>*/;
        }
        return n + sumTo(n - 1);
    }
}
