# Pick the Cable

The farm must link 2 buildings. It can use a fibre optic cable, a twisted pair cable or a wireless link. Each medium loses signal on the way, and each fits some jobs better. The farm calls 3 methods with its own numbers and checks what each returns.

- signalLeft: strength is how strong a signal is at the start. It loses lossPerUnit for each unit of distance. Return the strength that is left after distance units. A signal never drops below 0.
- repeatersNeeded: a cable carries a signal up to range units. A repeater renews the signal, so that it can go on for another range units. Return how many repeaters a run of distance units needs. A run of exactly range units needs 0.
- bestMedium: media[m][j] is the rating of medium m for factor j, from 1 to 5. weights[j] says how much factor j matters. The total of a medium is the sum of weights[j] times media[m][j]. Return the number of the medium with the highest total. When 2 media tie, return the lower number.

Example: signalLeft with strength 10, loss 3 and distance 2 returns 4. repeatersNeeded for distance 250 and range 100 returns 2. Take media {{5, 2, 4}, {2, 4, 1}} and weights {3, 1, 2}. The totals are 25 and 12, so bestMedium returns 0. Every test has a distance of at least 1 and a range of at least 2.

The code you start with has the outer lines written, and the method score is written for you. 3 places are left: signalLeft, the while loop of repeatersNeeded and the if block of bestMedium. Until they are done, it returns 0 from signalLeft.

## Lesson: Transmission Media (A2.3.2)

### Why here

Data must travel between buildings, and the farm can lay cable or use radio. The choice decides how fast the data goes, how far, how much it costs and who can listen. Bossy must weigh these factors, not pick by habit.

### Explain

A **transmission medium** is what carries the signal. 3 are in use.

- **Fibre optic cable** sends pulses of light along thin glass strands.
- **Twisted pair cable** sends electrical signals along pairs of copper wires that are twisted together, which cuts interference.
- **Wireless** sends radio waves through the air, so no cable is laid.

To **compare** the media, rate each one on the same factors.

- **Bandwidth:** how much data the medium carries each second.
- **Complexity of installation:** how hard it is to set up.
- **Cost:** what the medium and its installation cost.
- **Range:** how far a signal goes before it is too weak.
- **Susceptibility to interference:** how strongly other signals disturb it.
- **Attenuation:** how fast the signal gets weaker.
- **Reliability:** how often the link works when it is needed.
- **Security:** how hard it is to listen in.

| Factor | Fibre optic | Twisted pair | Wireless |
|---|---|---|---|
| Bandwidth | very high | medium | medium, shared |
| Installation | hard, needs skill | simple | none, but placing matters |
| Cost | high | low | low to medium |
| Range | many kilometres | about 100 metres a run | tens of metres indoors |
| Interference | almost none | some | high |
| Attenuation | very low | higher | high |
| Reliability | high | good | varies |
| Security | hard to tap | can be tapped | easiest to intercept |

The **advantages** of fibre are speed, range and safety, and its **disadvantages** are cost and difficult installation. Twisted pair is cheap and simple to install, but it has a short range and picks up some interference. Wireless is flexible and cheap to install, but it fades, suffers interference and can be intercepted, so it needs encryption.

A signal loses strength with distance. This is **attenuation**. When the signal gets too weak to read, a **repeater** renews it and the cable can go on.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int strength = 10;
        int loss = 3;
        for (int metres = 0; metres <= 4; metres = metres + 2) {
            int left = strength - loss * metres;
            if (left < 0) {
                left = 0;
            }
            System.out.println(metres + " units: signal " + left);
        }
        int[][] media = {{5, 2, 4}, {2, 4, 1}};
        int[] weights = {3, 1, 2};
        for (int m = 0; m < media.length; m++) {
            int score = 0;
            for (int j = 0; j < weights.length; j++) {
                score = score + weights[j] * media[m][j];
            }
            System.out.println("medium " + m + " scores " + score);
        }
    }
}
```

Output:

```text
0 units: signal 10
2 units: signal 4
4 units: signal 0
medium 0 scores 25
medium 1 scores 12
```

### Walk through it

| Distance | Working | Signal |
|---|---|---|
| 0 units | 10 - 3 * 0 | 10 |
| 2 units | 10 - 3 * 2 | 4 |
| 4 units | 10 - 3 * 4 is -2, so 0 | 0 |

Medium 0 scores 3 * 5 + 1 * 2 + 2 * 4 = 25. Medium 1 scores 3 * 2 + 1 * 4 + 2 * 1 = 12. The weights show what the farm cares about. A farm that cares most about the first factor picks medium 0.

bestMedium returns the number of the medium, not its total. Keep 2 variables: bestTotal and best. When the total of medium m is more than bestTotal, set best = m and bestTotal = total.

### Watch out

- There is no best medium for every job. The answer depends on which factors matter most.
- Attenuation grows with distance, so a long run needs repeaters or a medium with low loss.
- The loss repeats for every unit. Multiply it by the distance, do not subtract it once.
- A wireless link is not wrong because it is weaker. It is the right choice when cables cannot go there.
