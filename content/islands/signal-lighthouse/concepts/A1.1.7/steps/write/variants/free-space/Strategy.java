public class Strategy {
    // fits returns true when a file of size GB still fits. used GB are taken already.
    // The drive holds capacity GB.
    public boolean fits(int used, int size, int capacity) {
        boolean answer = false;
        //<edit>
        if (size <= capacity - used) {
            answer = true;
        }
        //</edit>
        return answer;
    }
}
