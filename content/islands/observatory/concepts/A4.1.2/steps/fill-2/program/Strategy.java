public class Strategy {
    public int roundsNeeded(int work, int units) {
        int rounds = work / units;
        if (work % units != 0) {
            rounds++;
        }
        return rounds;
    }
    public int idleUnits(int work, int units) {
        return ________(work, units) ________ units ________ work;
    }
}
