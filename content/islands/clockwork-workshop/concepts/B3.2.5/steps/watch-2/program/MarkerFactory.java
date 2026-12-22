// Factory pattern: 1 class decides which class to build.
public class MarkerFactory {
    public Marker make(int tile) {
        if (tile > 2) {
            return new Flag();
        }
        return new Marker();
    }
}
