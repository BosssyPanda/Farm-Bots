// A logic gate takes inputs that are true or false and gives 1 output.
// AND gives true only when both inputs are true. Java writes AND as &&.
// A truth table lists the output for every row of inputs:
//   a      b      a && b
//   false  false  false
//   false  true   false
//   true   false  false
//   true   true   true
boolean[] a = {false, false, true, true};
boolean[] b = {false, true, false, true};
for (int row = 0; row < 4; row++) {
    boolean out = a[row] && b[row];
    drone.watch("out", out);
    if (out) {
        drone.plant(Crop.WHEAT);
    } else {
        drone.plant(Crop.CARROT);
    }
    drone.moveEast();
}
