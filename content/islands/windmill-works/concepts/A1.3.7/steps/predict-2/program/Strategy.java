public class Strategy {
    public int timerLeft(int[] motion) {
        int timer = 0;
        for (int t = 0; t < motion.length; t++) {
            if (motion[t] == 1) {
                timer = 3;
            } else if (timer > 0) {
                timer--;
            }
        }
        return timer;
    }
}
