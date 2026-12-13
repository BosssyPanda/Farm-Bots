// The farm calls each method with a list of battery levels: at least 1 level, at most 12.
// A level below 50 needs charging. A level of 50 or more is charged.
public class Strategy {
    // Return how many levels are below 50.
    public int needCharge(int[] levels) {
        return 0;
    }

    // Return the levels of 50 or more, added together.
    public int chargedTotal(int[] levels) {
        return 0;
    }

    // Return true when no level is below 50.
    public boolean allCharged(int[] levels) {
        return false;
    }
}
