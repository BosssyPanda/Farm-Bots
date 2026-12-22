public class Strategy {
    // brighten gives every pixel the same job: add amount to it.
    public int[] brighten(int[] pixels, int amount) {
        int[] result = new int[pixels.length];
        for (int i = 0; i < pixels.length; i++) {
            //<edit>
            result[i] = pixels[i] + amount;
            //</edit>
        }
        return result;
    }
}
