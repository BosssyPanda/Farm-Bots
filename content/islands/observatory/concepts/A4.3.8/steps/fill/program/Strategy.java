public class Strategy {
    public int fire(int[] inputs, int[] weights, int bias) {
        int total = bias;
        for (int i = 0; i < inputs.length; i++) {
            total = total + inputs[i] * ________[i];
        }
        if (total ________ 0) {
            return ________;
        }
        return 0;
    }
}
