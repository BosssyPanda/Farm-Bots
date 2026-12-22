public class Strategy {
    // A device does up to units operations at once, in rounds. Return the rounds that work operations need.
    // A part round still takes a whole round. For work 10 and units 4 the answer is 3.
    public int roundsNeeded(int work, int units) {
        return 0;
    }

    // Each machine holds machineGb GB. Return how many machines hold dataGb GB.
    // For 25 GB on machines of 10 GB the answer is 3.
    public int machinesNeeded(int dataGb, int machineGb) {
        return 0;
    }

    // The devices from cheapest to dearest: "laptop" with 4 units, "GPU" with 64 and "TPU" with 256.
    // Return the first device that finishes work in at most maxRounds rounds, or "HPC" when none does.
    // For work 300 and maxRounds 6 the answer is "GPU".
    public String bestDevice(int work, int maxRounds) {
        return "";
    }
}
