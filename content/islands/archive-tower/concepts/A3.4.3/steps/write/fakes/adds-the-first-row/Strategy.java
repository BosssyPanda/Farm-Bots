public class Strategy {
    // slice returns the total of 1 month across all shops: it fixes 1 side of the cube.
    // sales[shop][month] holds the crates 1 shop sold in 1 month.
    public int slice(int[][] sales, int month) {
        int total = 0;
        //<edit>
        for (int m = 0; m < sales[0].length; m++) {
            total = total + sales[0][m];
        }
        //</edit>
        return total;
    }
}
