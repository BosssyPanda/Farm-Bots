public class Strategy {
    public int sacksFilled(int grain, int sackSize) {
        int sacks = 0;
        while (grain >= sackSize) {
            grain = grain - sackSize;
            sacks++;
        }
        return sacks;
    }
}
