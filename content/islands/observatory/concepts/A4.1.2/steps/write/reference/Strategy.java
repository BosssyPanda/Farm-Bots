public class Strategy {
    public int roundsNeeded(int work, int units) {
        int rounds = work / units;
        if (work % units != 0) {
            rounds = rounds + 1;
        }
        return rounds;
    }

    // bestDevice returns the cheapest device that finishes in at most maxRounds rounds.
    public String bestDevice(int work, int maxRounds) {
        String[] name = {"laptop", "GPU", "TPU"};
        int[] units = {4, 64, 256};
        String pick = "HPC";
        for (int i = name.length - 1; i >= 0; i--) {
            //<edit>
            if (roundsNeeded(work, units[i]) <= maxRounds) {
                pick = name[i];
            }
            //</edit>
        }
        return pick;
    }
}
