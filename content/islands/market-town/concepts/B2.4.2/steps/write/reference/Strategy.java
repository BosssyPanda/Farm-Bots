public class Strategy {
    // The numbers 1 to 100 are a sorted list, so a binary search can find the secret.
    public int guesses(int secret) {
        int low = 1;
        int high = 100;
        int count = 0;
        while (low <= high) {
            int mid = (low + high) / 2;
            count = count + 1;
            //<edit>
            if (mid == secret) {
                return count;
            }
            //</edit>
            if (mid < secret) {
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        return -1;
    }
}
