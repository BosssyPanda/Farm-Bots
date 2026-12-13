// Chart:  Process: trips = 0
//         Decision: crates > 0 ?
//           Yes: Process: crates = crates - 4
//                Process: trips = trips + 1, then back to the Decision
//           No:  Output trips
public class Strategy {
    public int trips(int crates) {
        int trips = 0;
        while (crates > 0) {
            crates = crates - 4;
            trips = trips + 1;
        }
        return trips;
    }
}
