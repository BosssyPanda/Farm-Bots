public class Strategy {
    // A technology has users people and gains growth people each year.
    // Return how many years pass until it has more than reviewAt users. Return 0 when it has already.
    // For 3 users, growth 4 and reviewAt 20 the users are 3, 7, 11, 15, 19 and 23, so the answer is 5.
    public int yearsToReview(int users, int growth, int reviewAt) {
        int years = 0;
        while (users <= reviewAt) {
            users = users + growth;
            years++;
        }
        return years;
    }

    // reach[i] is how many people technology i touches. Return how many reach more than reviewAt.
    // For {50, 900, 300, 1200} and reviewAt 400 the answer is 2.
    public int countPervasive(int[] reach, int reviewAt) {
        int pervasive = 0;
        for (int i = 0; i < reach.length; i++) {
            if (reach[i] >= reviewAt) {
                pervasive++;
            }
        }
        return pervasive;
    }

    // access[i] is the percent of group i that can use a technology.
    // Return the largest percent minus the smallest percent. For {70, 20, 55} the answer is 50.
    public int accessGap(int[] access) {
        int most = 0;
        int least = 100;
        for (int i = 0; i < access.length; i++) {
            if (access[i] > most) {
                most = access[i];
            }
            if (access[i] < least) {
                least = access[i];
            }
        }
        return most - least;
    }
}
