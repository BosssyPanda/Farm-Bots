public class Strategy {
    public int fullBaskets(int crops, int basketSize) {
        return crops / basketSize;
    }

    public double exactBaskets(int crops, int basketSize) {
        return (double) (crops / basketSize);
    }
}
