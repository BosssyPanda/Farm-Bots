public class Strategy {
    // Return the bales a pyramid with that many layers needs (0 to 200 layers): the top layer
    // has 1 bale, the next 2, and so on. balesNeeded(3) is 6, and balesNeeded(0) is 0.
    public int balesNeeded(int layers) {
        int total = 0;
        for (int layer = 1; layer <= layers; layer++) {
            total = total + layer;
        }
        return total;
    }

    // Return the most complete layers you can build with that many bales (0 to 20000 bales).
    // fullLayers(6) is 3, fullLayers(5) is 2, and fullLayers(0) is 0.
    public int fullLayers(int bales) {
        int layers = 0;
        int used = 0;
        while (used + layers + 1 <= bales) {
            layers = layers + 1;
            used = used + layers;
        }
        return layers;
    }
}
