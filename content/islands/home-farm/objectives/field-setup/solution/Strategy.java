public class Strategy {
    // The fence length all the way round. For a 3 by 4 field it is 14 metres.
    // This one is done for you: call it from fenceCost and gateCost.
    public int perimeter(int width, int height) {
        return 2 * (width + height);
    }

    // Fence all the way round at 3 coins a metre: for a 3 by 4 field the fence is 14 metres, so 42.
    public int fenceCost(int width, int height) {
        return 3 * perimeter(width, height);
    }

    // Seed at 2 coins a square metre: for a 3 by 4 field that is 12 square metres, so 24.
    public int seedCost(int width, int height) {
        return 2 * width * height;
    }

    // A fence longer than 40 metres needs the big gate, 25 coins; any other field gets the small gate, 10 coins.
    // A 3 by 4 field has a 14 metre fence, so 10. A fence of exactly 40 metres is the small gate.
    public int gateCost(int width, int height) {
        if (perimeter(width, height) > 40) {
            return 25;
        }
        return 10;
    }

    // The whole setup: the fence, the seed and the gate added together. A 3 by 4 field costs 42 + 24 + 10 = 76.
    public int setupCost(int width, int height) {
        return fenceCost(width, height) + seedCost(width, height) + gateCost(width, height);
    }
}
