public class Strategy {
    // Return what the sprinkler flowchart outputs for this moisture (0 to 99).
    // minutes(60) is 0, minutes(59) is 1 and minutes(0) is 7.
    public int minutes(int moisture) {
        int minutes = 0;
        while (moisture < 60) {
            if (moisture < 30) {
                moisture = moisture + 12;
            } else {
                moisture = moisture + 7;
            }
            minutes = minutes + 1;
        }
        return minutes;
    }
}
