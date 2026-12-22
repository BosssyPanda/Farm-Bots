public class Strategy {
    public void run(Drone drone, Farm farm) {
        int moves = rounds(9);
        for (int i = 0; i < moves; i++) {
            drone.moveEast();
        }
        drone.plant(Crop.CORN);
    }

    public int rounds(int length) {
        if (length <= 2) {
            return 0;
        }
        int left = rounds(length / 2);
        int right = rounds(length - length / 2);
        if (left /*<edit>*/<=/*</edit>*/ right) {
            return 1 + left;
        }
        return 1 + right;
    }
}
