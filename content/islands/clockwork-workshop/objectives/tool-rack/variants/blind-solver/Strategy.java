// The farm calls this file. You do not change it.
public class Strategy {
    // Kind codes: 0 is a Tool, 1 a Hammer, 2 a Saw, 3 a Drill.
    private Tool build(int kind) {
        if (kind == 1) {
            return new Hammer();
        }
        if (kind == 2) {
            return new Saw();
        }
        if (kind == 3) {
            return new Drill();
        }
        return new Tool();
    }

    // Put one tool of each kind on a rack and return what each does in the given minutes.
    // shift({0, 1, 2}, 6) is {6, 12, 2}.
    public int[] shift(int[] kinds, int minutes) {
        Tool[] rack = new Tool[kinds.length];
        for (int i = 0; i < kinds.length; i++) {
            rack[i] = build(kinds[i]);
        }
        int[] done = new int[rack.length];
        for (int i = 0; i < rack.length; i++) {
            done[i] = rack[i].work(minutes);
        }
        return done;
    }

    // Run a Drill at the given speed: minutes * speed.
    // fastDrill(5, 3) is 15.
    public int fastDrill(int minutes, int speed) {
        Drill drill = new Drill();
        return drill.work(minutes, speed);
    }

    // The label of each tool on the rack, joined with single spaces.
    // labels({0, 1, 3}) is "tool hammer drill".
    public String labels(int[] kinds) {
        String text = "";
        for (int i = 0; i < kinds.length; i++) {
            Tool tool = build(kinds[i]);
            if (i > 0) {
                text = text + " ";
            }
            text = text + tool.label();
        }
        return text;
    }
}
