// Where recursion fits:
// Fractal: a shape made of smaller copies of itself, such as a fern.
// Tree traversal: visit a node, then traverse each of its subtrees the same way.
// Quicksort: split a list into values below and above 1 chosen value, then sort each part the same way.
// A hedge of 7 splits the same way, until a piece is 2 or less (the base case):
//       7
//     /   \
//    3     4
//   / \   / \
//  1   2 2   2
public class Strategy {
    public void run(Drone drone, Farm farm) {
        long moves = cuts(7);
        for (int i = 0; i < moves; i++) {
            drone.moveEast();
        }
        drone.plant(Crop.WHEAT);
    }

    public long cuts(int length) {
        if (length <= 2) { return 0; }
        // The left piece is length / 2. The right piece is the rest: length - length / 2.
        return 1 + cuts(length / 2) + cuts(length - length / 2);
    }
}
