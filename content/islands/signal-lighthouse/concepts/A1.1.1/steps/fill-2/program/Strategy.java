public class Strategy {
    // The control unit sends the same instruction again and again.
    public int multiply(int number, int repeats) {
        int ac = ________;
        for (int pc = 0; pc < ________; pc++) {
            ac = alu(0, ac, number);
        }
        return ________;
    }

    public int alu(int operation, int x, int y) {
        if (operation == 0) { return x + y; }
        return x - y;
    }
}
