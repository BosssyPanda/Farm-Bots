public class Strategy {
    public long trimCost(int length) {
        if (length <= 2) {
            return 1;
        }
        //<edit>
        return 3 + trimCost(length / 2) + trimCost(length - length / 2);
        //</edit>
    }
}
