public class Strategy {
    public boolean same(int[] one, int[] two) {
        for (int i = 0; i < one.length; i++) {
            //<edit>
            if (one[i] == two[i]) {
                return false;
            }
            //</edit>
        }
        return true;
    }
}
