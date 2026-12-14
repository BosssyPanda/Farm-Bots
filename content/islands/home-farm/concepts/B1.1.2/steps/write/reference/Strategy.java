public class Strategy {
    public int tiles(int rows, int columns) {
        return rows * columns;
    }

    public int waterNeeded(int rows, int columns) {
        //<edit>
        return 4 * tiles(rows, columns);
        //</edit>
    }
}
