public class Strategy {
    public int kindOf(int metres) {
        if (metres <= 10) { return 1; }
        if (metres <= 1000) { return 2; }
        return 3;
    }

    public int countKind(int[] links, int kind) {
        int count = 0;
        for (int i = 0; i < links.length; i++) {
            if (kindOf(links[i]) == kind) { count++; }
        }
        return count;
    }
}
