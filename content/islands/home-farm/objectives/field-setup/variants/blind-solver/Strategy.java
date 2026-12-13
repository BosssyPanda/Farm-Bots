public class Strategy {
    private int fence(int width, int height) {
        return 2 * (width + height);
    }

    public int fenceCost(int width, int height) {
        return fence(width, height) * 3;
    }

    public int seedCost(int width, int height) {
        return width * height * 2;
    }

    public int gateCost(int width, int height) {
        if (fence(width, height) > 40) {
            return 25;
        }
        return 10;
    }

    public int setupCost(int width, int height) {
        return fenceCost(width, height) + seedCost(width, height) + gateCost(width, height);
    }
}
