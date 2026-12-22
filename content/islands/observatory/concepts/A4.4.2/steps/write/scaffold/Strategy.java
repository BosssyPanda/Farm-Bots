public class Strategy {
    // yearsToReview returns the years until a technology has more than reviewAt users.
    // Each year it gains growth users. Then its guidelines must be reassessed.
    public int yearsToReview(int users, int growth, int reviewAt) {
        int years = 0;
        while (users <= reviewAt) {
            //<edit>
            // Add growth to users. Then add 1 to years.
            //</edit>
        }
        return years;
    }
}
