public class Strategy {
    // repeatersNeeded: a cable carries a signal up to range units. A repeater renews it.
    // covered is how far the signal reaches. Each repeater adds range more units.
    public int repeatersNeeded(int distance, int range) {
        int repeaters = /*<edit>*/1/*</edit>*/;
        int covered = range;
        while (covered < distance) {
            repeaters++;
            covered = covered + range;
        }
        return repeaters;
    }
}
