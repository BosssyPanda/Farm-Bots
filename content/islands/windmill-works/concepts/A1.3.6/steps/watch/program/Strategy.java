// A control system keeps an output at a set point, the target.
// The sensor measures the output. A transducer turns a physical value
// into a signal. The controller's control algorithm works out a
// correction. The actuator applies it.
// Feedback sends the new output back to the sensor on every pass.
// A loop with feedback is closed-loop. A timer with no sensor is open-loop.
// Here Bossy's x is the output. He starts on (0, 0).
int target = 8;
for (int step = 0; step < 4; step++) {
    int output = drone.x();
    int error = target - output; // how far the output is from the target
    int change = error / 2;
    for (int k = 0; k < change; k++) {
        drone.moveEast();
    }
    drone.watch("error", error);
    drone.watch("change", change);
}
