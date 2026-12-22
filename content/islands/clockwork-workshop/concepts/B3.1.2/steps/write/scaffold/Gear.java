public class Gear {
    private int teeth;
    private int turns;
    public Gear(int teeth) {
        this.teeth = teeth;
    }
    public void turn(int times) {
        turns = turns + times;
    }
    // Box line: + teethPassed(): int. The teeth passed are the teeth times the turns.
    public int teethPassed() {
        //<edit>
        // Write 1 line: return the teeth times the turns.
        //</edit>
    }
}
