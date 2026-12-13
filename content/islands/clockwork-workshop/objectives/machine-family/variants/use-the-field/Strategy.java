// The farm calls this file. You do not change it.
public class Strategy {
    // Kind codes: 0 is a Machine, 1 a Press, 2 a Mill with 2 sails, 3 a Mill with 3 sails.
    private Machine build(int kind, int power) {
        if (kind == 1) {
            return new Press(power);
        }
        if (kind == 2) {
            return new Mill(power, 2);
        }
        if (kind == 3) {
            return new Mill(power, 3);
        }
        return new Machine(power);
    }

    // Build one machine for each kind, with the matching power, and add up their output for the hours.
    // total({0, 1}, {4, 4}, 3) is 4 * 3 + (4 * 3 + 10 * 3) = 54.
    public int total(int[] kinds, int[] powers, int hours) {
        Machine[] line = new Machine[kinds.length];
        for (int i = 0; i < kinds.length; i++) {
            line[i] = build(kinds[i], powers[i]);
        }
        int sum = 0;
        for (int i = 0; i < line.length; i++) {
            sum = sum + line[i].output(hours);
        }
        return sum;
    }

    // Build the same kinds with power 1 and join their names with single spaces.
    // names({0, 1, 2}) is "Machine Press Mill".
    public String names(int[] kinds) {
        String text = "";
        for (int i = 0; i < kinds.length; i++) {
            Machine machine = build(kinds[i], 1);
            if (i > 0) {
                text = text + " ";
            }
            text = text + machine.name();
        }
        return text;
    }
}
