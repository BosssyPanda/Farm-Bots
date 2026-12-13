// The farm calls this file. You do not change it.
public class Strategy {
    // Builds a tractor with the given fuel and drives each trip in turn.
    // The answer has one entry per trip (the tiles it drove), then the fuel left, then all the tiles driven.
    public int[] trips(int fuel, int[] trips) {
        Tractor tractor = new Tractor("Bench", fuel);
        int[] answer = new int[trips.length + 2];
        for (int i = 0; i < trips.length; i++) {
            answer[i] = tractor.drive(trips[i]);
        }
        answer[trips.length] = tractor.fuel();
        answer[trips.length + 1] = tractor.tilesDriven();
        return answer;
    }

    // Builds a tractor and returns its description. A negative fuel means it was built with a name only.
    public String label(String name, int fuel) {
        Tractor tractor;
        if (fuel < 0) {
            tractor = new Tractor(name);
        } else {
            tractor = new Tractor(name, fuel);
        }
        return tractor.describe();
    }
}
