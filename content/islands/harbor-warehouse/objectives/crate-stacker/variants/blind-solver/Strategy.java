public class Strategy {
    public int[] loaded(int[] moves) {
        int[] stack = new int[moves.length];
        int size = 0;
        int[] out = new int[moves.length];
        int count = 0;
        for (int i = 0; i < moves.length; i++) {
            if (moves[i] == 0) {
                if (size > 0) {
                    size = size - 1;
                    out[count] = stack[size];
                    count = count + 1;
                }
            } else {
                stack[size] = moves[i];
                size = size + 1;
            }
        }
        int[] result = new int[count];
        for (int i = 0; i < count; i++) {
            result[i] = out[i];
        }
        return result;
    }

    public int top(int[] moves) {
        int[] stack = new int[moves.length];
        int size = 0;
        for (int i = 0; i < moves.length; i++) {
            if (moves[i] == 0) {
                if (size > 0) {
                    size = size - 1;
                }
            } else {
                stack[size] = moves[i];
                size = size + 1;
            }
        }
        if (size == 0) {
            return -1;
        }
        return stack[size - 1];
    }
}
