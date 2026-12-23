public class Strategy {
    public int shareAfterFailure(int requests, int machines, int failed) {
        int working = ________ - failed;
        if (working == ________) {
            return 0;
        }
        return requests / ________;
    }
}
