public class Strategy {
    public int fullBaskets(int crops, int basketSize) {
        return (crops - crops % basketSize) / basketSize;
    }

    public double exactBaskets(int crops, int basketSize) {
        return crops * 1.0 / basketSize;
    }
}
