// Build the Gear class from the class diagram: press Lesson, then Full task. A new gear has made 0 turns.
// Add the two private attributes from the diagram.
public class Gear {
    private int teeth;
    private int turns;
    private int passed;

    // Store the number of teeth. Example: new Gear(12) has 12 teeth.
    public Gear(int teeth) {
        this.teeth = teeth;
    }

    // Add times to the turns made. Example: turn(3) on a new gear makes getTurns() 3.
    public void turn(int times) {
        turns = turns + times;
        passed = passed + teeth * times;
    }

    // The number of teeth.
    public int getTeeth() {
        return teeth;
    }

    // The turns made so far.
    public int getTurns() {
        return turns;
    }

    // Teeth times turns. Example: 12 teeth and 3 turns pass 36 teeth.
    public int teethPassed() {
        return passed;
    }
}
