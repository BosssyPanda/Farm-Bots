/**
 * The first program on the player's own farm (owner, 23 Dec 2026, "A small working program"): "It plants 3 wheat, waits and
 * harvests them. Run works on the first try and pays the first coins. Then the player makes it better." It uses only the
 * commands of the first lesson, plus waiting: the engine's drone.rest() is not built yet, so it waits by walking back and forth;
 * swap the loop for rest() when it lands (tests/engine/farmFirstProgram.test.mjs holds the 3 runs in a row).
 * Plain Java body of Strategy.run (wrapper strategy-body).
 */
export const FIRST_FARM_PROGRAM = `// My first farm program: plant 3 wheat, wait while it grows, then harvest it.
drone.plant(Crop.WHEAT);
drone.moveEast();
drone.plant(Crop.WHEAT);
drone.moveEast();
drone.plant(Crop.WHEAT);
for (int i = 0; i < 12; i++) {
    drone.moveWest();
    drone.moveEast();
}
drone.harvest();
drone.moveWest();
drone.harvest();
drone.moveWest();
drone.harvest();
`;
