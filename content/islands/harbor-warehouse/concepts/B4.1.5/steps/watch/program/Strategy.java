import java.util.HashSet;

public class Strategy {
    public void run(Drone drone, Farm farm) {
        // A set is an abstract data type (ADT): it holds each value once, in no fixed order.
        // An ADT is defined by what it does, not by how it stores values.
        // HashSet<Integer> is Java's set of whole numbers.
        // add puts a value in. contains asks if a value is in. size counts the values.
        int[] labels = {3, 1, 3, 2};
        HashSet<Integer> seen = new HashSet<Integer>();
        for (int i = 0; i < labels.length; i++) {
            drone.moveEast();
            // ! means not: plant only when the set has not seen the label.
            if (!seen.contains(labels[i])) {
                drone.plant(Crop.WHEAT);
            }
            seen.add(labels[i]);
            drone.watch("size", seen.size());
        }
    }
}
