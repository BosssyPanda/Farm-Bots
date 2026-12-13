public class Gear {
    private int teeth;
    private int turns;

    public Gear(int teeth) {
        this.teeth = teeth;
        this.turns = 0;
    }

    public void turn(int times) {
        turns = turns + times;
    }

    public int getTeeth() {
        return teeth;
    }

    public int getTurns() {
        return turns;
    }

    public int teethPassed() {
        return teeth * turns;
    }
}
