# Greenhouse Thermostat

The greenhouse has a heater and a vent. The farm calls your 2 methods with many temperatures. A mode is a number: 0 hold (everything off), 1 heater on, 2 vent open.

- mode: return the mode for the temperature, given the last mode. Apply these rules in order and stop at the first that fits: below 18 is 1; above 26 is 2; if lastMode is 1 and the temperature is still below 22, it is 1; if lastMode is 2 and the temperature is still above 22, it is 2; otherwise 0. mode(17, 0) is 1, mode(18, 0) is 0, mode(20, 1) is 1, mode(22, 1) is 0, mode(24, 2) is 2.
- simulate: return the temperature at the end of each hour. The temperature starts at start and the mode at 0. Each hour: find the new mode with mode(temperature, mode); a heater adds 2 degrees and a vent takes 2 away; then the weather changes the temperature by weather[i]; record the temperature. simulate(12, new int[] {0, 0}) is [14, 16].

The code you start with always holds, so the heater never comes on.

## Lesson: Control systems around us (A1.3.7)

### Why here

Bossy wants the greenhouse kept between cold and hot without anyone watching it. That job is a control system, and machines around you do the same job all day.

### Explain

A **control system** keeps something close to a wanted value. It runs one loop again and again:

- A **sensor** measures the world (a temperature, a door gap, a weight).
- A **controller** is the program that decides what to do with the reading.
- An **actuator** is the part that acts (a heater, a motor, a valve).
- **Feedback** means the result of the action is measured again by the sensor, so the next decision uses it.

You meet this loop in many devices:

- Heating thermostat: a temperature sensor switches the boiler on and off.
- Irrigation controller: a soil sensor opens the water valve when the ground is dry.
- Automatic door: a motion sensor opens the door and a timer closes it.
- Traffic lights: a timer or a road sensor changes the lights.
- Lift: floor buttons and a position sensor move the car and open the doors.
- Washing machine: a water level sensor and a timer pick each step of the wash.
- Home alarm: door and motion sensors trigger a siren.
- Self-driving car: cameras and radar steer, brake and speed up.

The simplest control is **on/off control**: the heater is either on or off. If it used one threshold, it would flick on at 17.9 and off at 18.1, again and again. A **dead band** fixes this. It uses 2 thresholds: start heating below 18, but stop only at 22. Between them the controller keeps doing what it did last time. That needs memory, so mode takes the last mode as an input.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] near = {0, 1, 0, 0, 0, 1};
        boolean open = false;
        int quiet = 0;
        for (int tick = 0; tick < near.length; tick++) {
            if (near[tick] == 1) {
                open = true;
                quiet = 0;
            } else {
                quiet = quiet + 1;
                if (quiet >= 2) {
                    open = false;
                }
            }
            System.out.println("tick " + tick + " open " + open);
        }
    }
}
```

Output:

```text
tick 0 open false
tick 1 open true
tick 2 open true
tick 3 open false
tick 4 open false
tick 5 open true
```

### Walk through it

| tick | near | quiet after | open after |
|---|---|---|---|
| 0 | 0 | 1 | false |
| 1 | 1 | 0 | true |
| 2 | 0 | 1 | true |
| 3 | 0 | 2 | false |
| 4 | 0 | 3 | false |
| 5 | 1 | 0 | true |

The door opens at once when someone is near. It closes only after 2 quiet ticks in a row, so one empty tick does not shut it. That wait is the same idea as a dead band: the controller does not react to every small change.

### Watch out

- Rule order matters. Test the outer limits (below 18, above 26) before the keep-going rules.
- The dead band needs the last mode. Without it the controller cannot tell heating up from cooling down.
- In simulate, call mode with the mode from the hour before, not a fresh 0 each hour.
