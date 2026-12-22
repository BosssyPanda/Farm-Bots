public class Strategy {
    // slice returns the total of 1 month across all shops: it fixes 1 side of the cube.
    // sales[shop][month] holds the crates 1 shop sold in 1 month.
    public int slice(int[][] sales, int month) {
        int total = 0;
        //<edit>
        for (int shop = 0; shop < sales.length; shop++) {
            total = total + sales[shop][month];
        }
        //</edit>
        return total;
    }
}
