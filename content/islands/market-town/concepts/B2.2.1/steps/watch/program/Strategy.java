// The import line lets this file use ArrayList.
import java.util.ArrayList;

public class Strategy {
    // A data structure is a way to keep many values together.
    // A static data structure, such as an array, has a fixed size.
    // A dynamic data structure, such as an ArrayList, can grow and shrink. Behind the scenes it
    // keeps its elements in an array. When that array is full, it makes a bigger one and copies them.
    // Compare: an array wastes no memory. A list spends time and spare memory to grow. Known size: use an array.
    // ArrayList<Integer> is a list of int values. add puts an element at the end,
    // and size says how many elements the list holds.
    public void run(Drone drone, Farm farm) {
        ArrayList<Integer> crates = new ArrayList<Integer>();
        for (int i = 0; i < 4; i++) {
            crates.add(10 + i);
            drone.watch("size", crates.size());
            drone.plant(Crop.WHEAT);
            drone.moveEast();
        }
    }
}
