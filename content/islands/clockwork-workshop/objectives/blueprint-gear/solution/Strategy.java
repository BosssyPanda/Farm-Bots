// The farm calls this file. You do not change it.
public class Strategy {
    // Builds a gear with the given teeth, turns it once for each entry in turns, and reports on it.
    // The answer is {teeth, turns made, teeth passed}.
    public int[] spin(int teeth, int[] turns) {
        Gear gear = new Gear(teeth);
        for (int i = 0; i < turns.length; i++) {
            gear.turn(turns[i]);
        }
        return new int[] {gear.getTeeth(), gear.getTurns(), gear.teethPassed()};
    }
}
