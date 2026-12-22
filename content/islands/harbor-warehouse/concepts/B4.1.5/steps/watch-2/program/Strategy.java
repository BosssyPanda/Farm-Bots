import java.util.HashSet;

public class Strategy {
    public void run(Drone drone, Farm farm) {
        int[] labels = {9, 6, 4, 9, 1};
        HashSet<Integer> flagged = new HashSet<Integer>();
        flagged.add(4);
        flagged.add(9);
        flagged.add(9);
        drone.watch("size", flagged.size());
        for (int i = 0; i < labels.length; i++) {
            drone.moveEast();
            if (flagged.contains(labels[i])) {
                drone.plant(Crop.PUMPKIN);
            }
        }
    }
}
