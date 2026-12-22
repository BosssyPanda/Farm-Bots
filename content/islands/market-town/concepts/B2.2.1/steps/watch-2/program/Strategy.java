import java.util.ArrayList;
public class Strategy {
    public void run(Drone drone, Farm farm) {
        ArrayList<Integer> orders = new ArrayList<Integer>();
        for (int i = 0; i < 4; i++) {
            orders.add(20 + i);
            drone.plant(Crop.CORN);
            drone.moveEast();
        }
        // remove takes the element at that index out, so the list gets shorter.
        orders.remove(3);
        orders.remove(2);
        drone.watch("size", orders.size());
    }
}
