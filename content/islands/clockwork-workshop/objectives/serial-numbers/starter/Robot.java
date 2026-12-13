// Build the Robot class. Which variable belongs to every robot together (the count of robots built),
// and which belongs to each robot on its own (its serial number and its charge)? Add them as private variables.
public class Robot {
    // Count this robot as built. Its serial number is the new count: the first robot built gets 1.
    // It keeps its charge.
    public Robot(int charge) {
    }

    // This robot's serial number. Example: the third robot built has serial 3.
    public int serial() {
        return 0;
    }

    // This robot's charge.
    public int charge() {
        return 0;
    }

    // Use up cost charge, but never go below 0. Example: charge 10 and work(4) leaves 6; work(40) leaves 0.
    public void work(int cost) {
    }

    // How many robots have been built so far, all together.
    public static int built() {
        return 0;
    }

    // The charge a number of jobs costs: each job costs 3. Example: costOf(4) is 12.
    public static int costOf(int jobs) {
        return 0;
    }
}
