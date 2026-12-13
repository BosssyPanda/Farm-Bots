// Chart:  Process: baskets = 0
//         Decision: crops >= 6 ?
//           Yes: Process: crops = crops - 6
//                Process: baskets = baskets + 1, then back to the Decision
//           No:  Output baskets
public class Strategy {
    public int baskets(int crops) {
        int baskets = 0;
        //<edit>
        // Write 1 line here: the Decision box.
        //</edit>
            crops = crops - 6;
            baskets = baskets + 1;
        }
        return baskets;
    }
}
