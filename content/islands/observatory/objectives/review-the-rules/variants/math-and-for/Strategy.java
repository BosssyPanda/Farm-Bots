public class Strategy {
    // The loop variable counts years and the users after that many years are worked out.
    public int yearsToReview(int users, int growth, int reviewAt) {
        int years = 0;
        for (int now = users; now <= reviewAt; now = now + growth) {
            years++;
        }
        return years;
    }

    public int countPervasive(int[] reach, int reviewAt) {
        int total = 0;
        for (int i = 0; i < reach.length; i++) {
            total = total + (reach[i] > reviewAt ? 1 : 0);
        }
        return total;
    }

    // Math.max and Math.min keep the largest and the smallest value seen so far.
    public int accessGap(int[] access) {
        int most = access[0];
        int least = access[0];
        for (int i = 1; i < access.length; i++) {
            most = Math.max(most, access[i]);
            least = Math.min(least, access[i]);
        }
        return most - least;
    }
}
