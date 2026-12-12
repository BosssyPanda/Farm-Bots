public class Strategy {
    public int fullBaskets(int crops, int basketSize) {
        return (crops + basketSize - 1) / basketSize;
    }

    public double exactBaskets(int crops, int basketSize) {
        return (double) crops / basketSize;
    }
}
