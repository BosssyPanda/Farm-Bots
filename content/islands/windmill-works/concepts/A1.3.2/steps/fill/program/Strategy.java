public class Strategy {
    // usage returns the total minutes of the jobs that user userId ran. This is accounting.
    // owner[i] is the user of job i. minutes[i] is how long job i ran.
    public int usage(int[] owner, int[] minutes, int userId) {
        int total = 0;
        for (int i = 0; i < minutes.length; i++) {
            if (owner[i] ________ userId) {
                total = total + ________;
            }
        }
        return ________;
    }
}
