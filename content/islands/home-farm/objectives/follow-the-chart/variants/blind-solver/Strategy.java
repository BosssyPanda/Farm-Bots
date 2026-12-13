public class Strategy {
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
