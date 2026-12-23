public class Strategy {
    public int waiting(int requests, int servers, int capacity) {
        int canAnswer = ________ * capacity;
        if (requests ________ canAnswer) {
            return requests - ________;
        }
        return 0;
    }
}
