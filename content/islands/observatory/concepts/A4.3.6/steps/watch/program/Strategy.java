public class Strategy {
    // Reinforcement learning: an agent learns by trial and error.
    // The agent is the drone. The environment is the world it acts on.
    // A state is what the agent sees right now. An action is a move it can make.
    // After each action the environment gives a reward. A high reward is good.
    // The drone keeps a value for the action: how good the action seems.
    public void run(Drone drone, Farm farm) {
        double value = 2.0;
        for (int round = 0; round < 3; round++) {
            value = learn(value, 10.0, 4.0, 0.5, 0.5);
            drone.watch("value", value);
            drone.moveEast();
        }
        drone.plant(Crop.CORN);
    }

    // old: the value now. reward: what the environment gave. bestNext: the best value of the next state.
    // rate is the learning rate: how big the nudge is. A double holds decimals.
    // discount is the discount factor: how much the future counts.
    public double learn(double old, double reward, double bestNext, double rate, double discount) {
        return old + rate * (reward + discount * bestNext - old);
    }
}
