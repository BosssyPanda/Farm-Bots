public class Strategy {
    public int balesNeeded(int layers) {
        int total = 0;
        for (int layer = 1; layer <= layers; layer++) {
            total = total + layer;
        }
        return total;
    }

    public int fullLayers(int bales) {
        int layers = 0;
        int left = bales;
        int next = 1;
        while (left >= next) {
            left = left - next;
            layers = layers + 1;
            next = next + 1;
        }
        return layers;
    }
}
