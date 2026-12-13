import java.util.ArrayList;

public class Strategy {
    public int[] loaded(int[] moves) {
        int[] stack = new int[moves.length];
        int size = 0;
        ArrayList<Integer> boat = new ArrayList<Integer>();
        for (int i = 0; i < moves.length; i++) {
            if (moves[i] == 0) {
                if (size > 0) {
                    size = size - 1;
                    boat.add(stack[size]);
                }
            } else {
                stack[size] = moves[i];
                size = size + 1;
            }
        }
        int[] result = new int[boat.size()];
        for (int i = 0; i < result.length; i++) {
            result[i] = boat.get(i);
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
        if (size > 0) {
            return stack[size - 1];
        }
        return -1;
    }
}
