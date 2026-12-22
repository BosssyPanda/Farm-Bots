import java.util.ArrayList;
public class Bag {
    private ArrayList<Integer> crates = new ArrayList<Integer>();
    public void add(int label) {
        crates.add(label);
    }
    public int count(int label) {
        int found = 0;
        for (int i = 0; i < crates.size(); i++) {
            if (crates.________(i) == ________) {
                found = ________;
            }
        }
        return found;
    }
}
