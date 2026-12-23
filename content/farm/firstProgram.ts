/**
 * The first program on the player's own farm (owner, 23 Dec 2026, "A small working program"): "It plants 3 wheat, waits and
 * harvests them. Run works on the first try and pays the first coins. Then the player makes it better." It uses only the
 * commands of the first lesson plus drone.rest() (tests/engine/farmFirstProgram.test.mjs holds the 3 runs in a row on the engine).
 * Plain Java body of Strategy.run (wrapper strategy-body).
 */
export const FIRST_FARM_PROGRAM = `// My first farm program: plant 3 wheat, wait while it grows, then harvest it.
drone.plant(Crop.WHEAT);
drone.moveEast();
drone.plant(Crop.WHEAT);
drone.moveEast();
drone.plant(Crop.WHEAT);
for (int i = 0; i < 10; i++) {
    drone.rest();
}
drone.harvest();
drone.moveWest();
drone.harvest();
drone.moveWest();
drone.harvest();
`;
