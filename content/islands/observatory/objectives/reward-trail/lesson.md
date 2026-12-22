# Reward Trail

Bossy's scout drone learns which way to fly by trying moves and collecting rewards. The farm calls your 3 methods with many different numbers.

- learn: return the new value of a move: old + rate * (reward + discount * bestNext - old). learn(2.0, 10.0, 4.0, 0.5, 0.5) is 7.0.
- greedy: return the index of the largest number in values. A tie goes to the lowest index: greedy({3, 9, 9}) is 1.
- choose: roll is a dice roll from 0 to 99. When roll is below explorePercent, the drone explores: return roll % values.length. Otherwise it exploits: return greedy(values). choose({4, 8, 6}, 8, 30) is 2, because 8 is below 30 and 8 % 3 is 2. choose({4, 8, 6}, 40, 30) is 1.

The code you start with returns 0 from every method, so the drone never learns anything.

## Lesson: Learning from rewards (A4.3.6)

### Why here

The scout cannot see the whole archipelago. It has to try moves and remember which ones paid off. Bossy calls this learning by reward, not by instruction.

### Explain

In **reinforcement learning**, a program learns by trial and error instead of from labelled examples.

- The **agent** is the learner: here, the drone.
- The **environment** is everything the agent acts on: here, the islands and the wind.
- A **state** is what the agent sees right now.
- An **action** is a move the agent can make from that state.
- A **reward** is a number the environment gives back after an action. A high reward means a good move.
- The agent aims for the highest **cumulative reward**: the total it collects over time, not just the next step.
- Its **policy** is its rule for choosing an action in each state.

The agent keeps a **value** for each move. After a move, it nudges the value toward "the reward now, plus the discounted best value of the next state". The **learning rate** says how big the nudge is. The **discount** says how much future reward counts against reward now. A rate of 0 learns nothing, and a rate of 1 forgets the old value.

The agent also faces a choice. **Exploration** means trying a move it knows little about. **Exploitation** means using the move that looks best so far. A good policy does both.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        double value = 0.0;
        double reward = 10.0;
        double rate = 0.5;
        for (int step = 1; step <= 3; step++) {
            value = value + rate * (reward - value);
            System.out.println("step " + step + ": value " + value);
        }
        System.out.println("goal is " + reward);
    }
}
```

Output:

```text
step 1: value 5.0
step 2: value 7.5
step 3: value 8.75
goal is 10.0
```

### Walk through it

| Step | Value before | Gap (reward - value) | Nudge (rate * gap) | Value after |
|---|---|---|---|---|
| 1 | 0.0 | 10.0 | 5.0 | 5.0 |
| 2 | 5.0 | 5.0 | 2.5 | 7.5 |
| 3 | 7.5 | 2.5 | 1.25 | 8.75 |

Each nudge covers half of what is left, so the value climbs toward 10 but never overshoots it. This example uses no next state, so the discount part is left out.

### Watch out

- Work out the brackets first: the reward plus the discounted next value, then subtract the old value, then multiply by the rate.
- To keep the lowest index on a tie, replace the best index only when a value is strictly larger.
- Explore only when roll is below explorePercent. A roll equal to it exploits.
