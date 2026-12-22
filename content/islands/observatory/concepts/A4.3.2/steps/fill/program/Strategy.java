public class Strategy {
    // The k nearest seeds vote. Each has a label: 0 is a weed, 1 is a crop.
    // ones counts the votes for a crop: adding every label counts them, because a crop is 1 and a weed is 0.
    // A crop wins when more than half of the votes are 1.
    public int vote(int[] labels) {
        int ones = 0;
        for (int i = 0; i < labels.length; i++) {
            ones = ones + ________;
        }
        if (ones * 2 > ________) {
            return 1;
        }
        return ________;
    }
}
