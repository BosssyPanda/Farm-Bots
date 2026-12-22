// A logic diagram joins gates with wires. This one is A OR (NOT B):
//   B --> NOT --> wire 2 --+
//   A ---------------------> OR --> wire 3 (the output)
// Wire 0 is A and wire 1 is B. Row i of the list makes wire 2 + i.
// A row is {code, in1, in2}: 0 is AND, 1 is OR, 2 is NOT. NOT reads only in1.
int[][] wiring = {{2, 1, 0}, {1, 0, 2}};
boolean[] wire = {true, true, false, false};
for (int i = 0; i < wiring.length; i++) {
    boolean x = wire[wiring[i][1]];
    boolean y = wire[wiring[i][2]];
    if (wiring[i][0] == 0) {
        wire[2 + i] = x && y;
    } else if (wiring[i][0] == 1) {
        wire[2 + i] = x || y;
    } else {
        wire[2 + i] = !x;
    }
    drone.watch("wire " + (2 + i), wire[2 + i]);
    if (wire[2 + i]) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
