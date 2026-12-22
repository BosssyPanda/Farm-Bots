public class Strategy {
    // Return true for a private address: first is 10, or first is 172 and second is from 16 to 31,
    // or first is 192 and second is 168. isPrivate(172, 20) is true and isPrivate(8, 8) is false.
    public boolean isPrivate(int first, int second) {
        return false;
    }

    // Return how many different addresses bits bits can make. Each bit is 0 or 1. For 3 bits it is 8.
    public int addressCount(int bits) {
        return 0;
    }

    // hosts lists the hosts behind a router. The first host gets the public port 5000, the next 5001, and so on.
    // Return the public port of host, or -1 when host is not in the list. For {12, 7, 30} and host 7 it is 5001.
    public int natPort(int[] hosts, int host) {
        return 0;
    }
}
