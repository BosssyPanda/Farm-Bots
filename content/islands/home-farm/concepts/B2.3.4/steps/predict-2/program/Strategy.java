public class Strategy {
    public int price(int crates) {
        if (crates > 10) {
            return crates * 3;
        }
        return crates * 4;
    }
}
