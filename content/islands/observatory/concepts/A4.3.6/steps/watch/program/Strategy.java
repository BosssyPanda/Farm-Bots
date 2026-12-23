public class Strategy {
    // Reinforcement learning: an agent learns by trial and error.
    // The agent is the drone. The environment is the world it acts on.
    // After each try the environment gives a reward. A high reward is good.
    // The drone keeps a value for its action: how good the action seems.
    public void run(Drone drone, Farm farm) {
        double value = 2.0;
        for (int round = 0; round < 3; round++) {
            value = learn(value, 10.0, 0.5);
            drone.watch("value", value);
            drone.moveEast();
        }
        drone.plant(Crop.CORN);
    }

    // old: the value now. reward: what the environment gave.
    // rate is the learning rate: how big the nudge is. A double holds decimals.
    public double learn(double old, double reward, double rate) {
        return old + rate * (reward - old);
    }
}
