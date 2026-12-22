public class Strategy {
    public int fire(int[] inputs, int[] weights, int bias) {
        int total = bias;
        for (int i = 0; i < inputs.length; i++) {
            total = total + inputs[i] * weights[i];
        }
        if (total > 0) {
            return 1;
        }
        return 0;
    }

    // Training: error is wanted minus what fire returns. The new bias goes last.
    public int[] learn(int[] inputs, int[] weights, int bias, int wanted) {
        int error = wanted - fire(inputs, weights, bias);
        int[] result = new int[weights.length + 1];
        for (int i = 0; i < weights.length; i++) {
            //<edit>
            // Write 1 line here: set result[i] to the weight plus error times its input.
            //</edit>
        }
        result[weights.length] = bias + error;
        return result;
    }
}
