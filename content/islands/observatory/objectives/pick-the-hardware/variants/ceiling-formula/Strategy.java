public class Strategy {
    // Adding units - 1 first makes every part round count as a whole one.
    public int roundsNeeded(int work, int units) {
        return (work + units - 1) / units;
    }

    public int machinesNeeded(int dataGb, int machineGb) {
        return (dataGb + machineGb - 1) / machineGb;
    }

    // The cheapest device is tried first, and the first fit is returned at once.
    public String bestDevice(int work, int maxRounds) {
        if (roundsNeeded(work, 4) <= maxRounds) {
            return "laptop";
        }
        if (roundsNeeded(work, 64) <= maxRounds) {
            return "GPU";
        }
        if (roundsNeeded(work, 256) <= maxRounds) {
            return "TPU";
        }
        return "HPC";
    }
}
