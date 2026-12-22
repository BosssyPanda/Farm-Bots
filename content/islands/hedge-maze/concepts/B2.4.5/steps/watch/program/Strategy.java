// The calls of walk(drone, 3), first call at the top:
// walk(3) moves, then calls walk(2)
// walk(2) moves, then calls walk(1)
// walk(1) moves, then calls walk(0)
// walk(0) plants and calls nothing: the calls stop
// Base case: an input so small that the answer is known. It stops the calls.
// Recursive case: the method calls itself with a smaller input.
public class Strategy {
    public void run(Drone drone, Farm farm) {
        walk(drone, 3);
    }

    public void walk(Drone drone, int steps) {
        if (steps == 0) { // base case
            drone.plant(Crop.WHEAT);
        } else { // recursive case
            drone.moveEast();
            walk(drone, steps - 1);
        }
    }
}
