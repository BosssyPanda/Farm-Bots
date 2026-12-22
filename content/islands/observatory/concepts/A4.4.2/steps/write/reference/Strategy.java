public class Strategy {
    // yearsToReview returns the years until a technology has more than reviewAt users.
    // Each year it gains growth users. Then its guidelines must be reassessed.
    public int yearsToReview(int users, int growth, int reviewAt) {
        int years = 0;
        //<edit>
        for (int now = users; now <= reviewAt; now = now + growth) {
            years++;
        }
        //</edit>
        return years;
    }
}
