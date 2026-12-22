# Mill Governor

The governor keeps the millstone near a target speed while the wind gusts. The farm calls your 2 methods with many different speeds, targets and gusts.

- correction: the controller's rule. Correct half of the error. The error is target - speed, and the correction is (target - speed) / 2 in Java whole-number division, which drops the half toward zero. An error of 5 gives 2; an error of -5 gives -2. correction(60, 65) is 2.
- govern: the closed loop. For each gust in order: (1) the wind adds the gust to the speed; (2) the sensor reads the speed and the controller works out correction(speed, target); (3) the sails add the correction to the speed; (4) the new speed is recorded. Return the recorded speeds, one per gust. govern(60, 65, {3}) is {64}: 63 after the gust, error 2, correction 1, so 64.

Speeds run from 20 to 100, targets from 40 to 80, and there are 1 to 8 gusts of -20 to 20.

In the code you start with, correction always returns 0, so the speed never moves back toward the target.

## Lesson: Control systems (A1.3.6)

### Why here

A mill that runs too fast burns its bearings. One that runs too slow grinds nothing. The governor watches the speed and nudges it back, all day long.

### Explain

A **control system** keeps something at a wanted value. Its parts:

- The **input** is the wanted value, the target. It is also called the **set point**.
- The **sensor** measures what is happening. A **transducer** turns a physical thing, such as speed or heat, into a signal the controller can read.
- The **controller** runs the **control algorithm**: the rule that decides what to do.
- The **actuator** is the part that acts on the process, such as the sails.
- The process produces the **output**, here the millstone speed.
- **Feedback** means the output is measured and fed back in, so the next decision can use it.

An **open-loop** system has no feedback. A timer that runs the stone for 10 minutes is open-loop: it does not look at the result. A **closed-loop** system corrects itself, because it measures and compares with the target on every pass.

Your governor is a closed loop: gust, sense, correct, record, and round again.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int target = 100;
        int level = 20;
        for (int step = 1; step <= 4; step++) {
            int shortfall = target - level;
            level = level + shortfall / 4;
            System.out.println("step " + step + ": level " + level);
        }
    }
}
```

Output:

```text
step 1: level 40
step 2: level 55
step 3: level 66
step 4: level 74
```

### Walk through it

| Step | Shortfall (error) | Added (a quarter) | New level |
|---|---|---|---|
| 1 | 100 - 20 = 80 | 20 | 40 |
| 2 | 100 - 40 = 60 | 15 | 55 |
| 3 | 100 - 55 = 45 | 11 | 66 |
| 4 | 100 - 66 = 34 | 8 | 74 |

A tank is filled toward a level by adding a quarter of the shortfall each time. The level climbs fast at first, then slower as the shortfall shrinks. In step 3, 45 / 4 is 11, because whole-number division drops the rest.

### Watch out

- Each step must start from the speed the step before left. Do not reset it to the starting speed.
- The wind changes the speed before the sensor reads it. Read after adding the gust, not before.
- Do not rewrite half of the error as an average of 2 numbers. Negative errors round differently, and the farm checks every rounding.
