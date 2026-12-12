public class Strategy {
    public boolean isRipe(int growth) {
        if (growth < 5) {
            return false;
        } else {
            return true;
        }
    }
}
