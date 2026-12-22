int[] best = {2, 3, 3, 5, 5};
int generation = 0;
// The termination rule: stop when a seed has fitness 5, a full match.
while (generation < best.length && best[generation] < 5) {
    drone.watch("generation", generation);
    drone.watch("best", best[generation]);
    drone.plant(Crop.WHEAT);
    drone.moveEast();
    generation++;
}
drone.watch("stopped at", generation);
