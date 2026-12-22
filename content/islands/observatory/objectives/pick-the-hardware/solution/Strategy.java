public class Strategy {
    // A device does up to units operations at once, in rounds. Return the rounds that work operations need.
    // A part round still takes a whole round. For work 10 and units 4 the answer is 3.
    public int roundsNeeded(int work, int units) {
        int rounds = work / units;
        if (work % units != 0) {
            rounds = rounds + 1;
        }
        return rounds;
    }

    // Each machine holds machineGb GB. Return how many machines hold dataGb GB.
    // For 25 GB on machines of 10 GB the answer is 3.
    public int machinesNeeded(int dataGb, int machineGb) {
        int machines = 1;
        int room = machineGb;
        while (room < dataGb) {
            machines++;
            room = room + machineGb;
        }
        return machines;
    }

    // The devices from cheapest to dearest: "laptop" with 4 units, "GPU" with 64 and "TPU" with 256.
    // Return the first device that finishes work in at most maxRounds rounds, or "HPC" when none does.
    // For work 300 and maxRounds 6 the answer is "GPU".
    public String bestDevice(int work, int maxRounds) {
        String[] name = {"laptop", "GPU", "TPU"};
        int[] units = {4, 64, 256};
        String pick = "HPC";
        for (int i = name.length - 1; i >= 0; i--) {
            if (roundsNeeded(work, units[i]) <= maxRounds) {
                pick = name[i];
            }
        }
        return pick;
    }
}
