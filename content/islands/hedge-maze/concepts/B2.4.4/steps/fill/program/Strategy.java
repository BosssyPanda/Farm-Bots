public class Strategy {
    public int pieces(int length) {
        if (length <= 2) {
            return ________;
        }
        return pieces(length / 2) + pieces(________);
    }
}
