// Chart:  Process: trips = 0
//         Decision: crates > 0 ?
//           Yes: Process: crates = crates - 5
//                Process: trips = trips + 1, then back to the Decision
//           No:  Output trips
public class Strategy {
    public int trips(int crates) {
        int trips = 0;
        ________ (crates ________ 0) {
            crates = crates - 5;
            trips = trips + 1;
        }
        return trips;
    }
}
