public class Strategy {
    // roundsNeeded returns the rounds that a job of work operations needs.
    // Each round does up to units operations at once.
    public int roundsNeeded(int work, int units) {
        int rounds = work / units;
        if (work ________ units != 0) {
            rounds = rounds ________ 1;
        }
        return ________;
    }
}
