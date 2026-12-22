// Wire 0 is A and wire 1 is B. Each gate makes the next wire.
boolean a = false;
boolean b = false;
boolean both = a && b;
boolean notB = !b;
boolean out = both || notB;
boolean[] wires = {both, notB, out};
for (int i = 0; i < wires.length; i++) {
    drone.watch("wire " + (2 + i), wires[i]);
    if (wires[i]) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
