import java.util.ArrayList;

public class Strategy {
    public int[] afterFirstSold(int[] weights) {
        ArrayList<Integer> list = new ArrayList<Integer>();
        for (int i = 0; i < weights.length; i++) {
            list.add(weights[i]);
        }
        list.remove(/*<edit>*/2/*</edit>*/);
        // An array's length is fixed when it is made, so it gets exactly list.size() elements.
        int[] result = new int[list.size()];
        for (int i = 0; i < result.length; i++) {
            result[i] = list.get(i);
        }
        return result;
    }
}
