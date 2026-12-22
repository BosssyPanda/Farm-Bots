public class Strategy {
    public int weighted(int[] inputs, int[] weights, int bias) {
        int total = /*<edit>*/bias/*</edit>*/;
        for (int i = 0; i < inputs.length; i++) {
            total = total + inputs[i] * weights[i];
        }
        return total;
    }
}
