public class Strategy {
    public int seeds(int rows) {
        int total = 0;
        int inRow = 1;
        for (int row = 0; row < rows; row++) {
            total = total + inRow;
            inRow = inRow + 2;
        }
        return total;
    }
}
