public class Strategy {
    public int lifted(int[] moves) {
        int[] stack = new int[moves.length];
        int size = 0;
        int count = 0;
        for (int i = 0; i < moves.length; i++) {
            if (moves[i] == 0) {
                if (size >= 0) {
                    size = size - 1;
                    count = count + 1;
                }
            } else {
                stack[size] = moves[i];
                size = size + 1;
            }
        }
        return count;
    }
}
