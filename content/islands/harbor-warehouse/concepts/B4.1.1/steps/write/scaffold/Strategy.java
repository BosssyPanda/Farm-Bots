import java.util.ArrayList;
public class Strategy {
    public int takeOut(int[] labels, int label) {
        ArrayList<Integer> crates = new ArrayList<Integer>();
        for (int i = 0; i < labels.length; i++) {
            crates.add(labels[i]);
        }
        // indexOf returns the index of the first crate with this label, or -1 if none.
        int index = crates.indexOf(label);
        //<edit>
        // Write the if block here: return -1 when no crate carries the label.
        //</edit>
        crates.remove(index);
        int total = 0;
        for (int i = 0; i < crates.size(); i++) {
            total = total + crates.get(i);
        }
        return total;
    }
}
