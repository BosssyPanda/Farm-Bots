public class Strategy {
    // totalMinutes returns the processor minutes that all jobs used. This is accounting.
    // minutes[i] is how long job i ran.
    public int totalMinutes(int[] minutes) {
        int total = 0;
        for (int i = 0; i < minutes.length; i++) {
            total = total /*<edit>*/-/*</edit>*/ minutes[i];
        }
        return total;
    }
}
