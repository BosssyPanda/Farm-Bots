public class Strategy {
    // Return what the sprinkler flowchart outputs for this moisture (0 to 99).
    // minutes(60) is 0, minutes(59) is 1 and minutes(0) is 7.
    public int minutes(int moisture) {
        int count = 0;
        while (moisture < 30) {
            moisture = moisture + 12;
            count = count + 1;
        }
        while (moisture < 60) {
            moisture = moisture + 7;
            count = count + 1;
        }
        return count;
    }
}
