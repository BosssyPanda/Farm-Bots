public class Strategy {
    // roundsNeeded returns the rounds that work operations need on a device.
    public int roundsNeeded(int work, int units) {
        int rounds = work / units;
        if (work % units != 0) {
            rounds = rounds + 1;
        }
        return rounds;
    }

    // bestDevice returns the cheapest device that finishes within maxRounds rounds.
    // The loop runs from the last device to the first, so the cheapest fit comes last.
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
