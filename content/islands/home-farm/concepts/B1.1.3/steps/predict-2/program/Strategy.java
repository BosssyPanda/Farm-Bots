public class Strategy {
    public int bricks(int rows) {
        int total = 0;
        int inRow = 5;
        for (int row = 0; row < rows; row++) {
            total = total + inRow;
            inRow = inRow - 1;
        }
        return total;
    }
}
