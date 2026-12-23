public class Strategy {
    public int branches(int level) {
        if (level == ________) {
            return 1;
        }
        return 1 + branches(________) + branches(level - 1) + branches(level - 1);
    }
}
