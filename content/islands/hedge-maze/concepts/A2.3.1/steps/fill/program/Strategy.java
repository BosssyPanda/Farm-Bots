public class Strategy {
    // isPrivate: true for an address that is for use inside 1 network.
    // 172 is private when the second number is in a range.
    public boolean isPrivate(int first, int second) {
        if (first == 10) {
            return true;
        }
        if (first == 172 && second >= ________ && second <= ________) {
            return true;
        }
        return first == 192 && second == 168;
    }
}
