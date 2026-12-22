// A genetic algorithm breeds good answers, the way nature does.
// A seed is 1 candidate answer. Its genes are 0s and 1s in an array.
// A fitness function scores a seed: here, how many genes match the target.
int[] target = {1, 1, 0, 1, 0};
int[] seed = {1, 0, 0, 1, 1};
int same = 0;
for (int i = 0; i < seed.length; i++) {
    if (seed[i] == target[i]) {
        same++;
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
drone.watch("fitness", same);
// The population is the group of seeds. Selection keeps the fittest as parents.
// Crossover mixes 2 parents. Mutation flips 1 gene at random. Each round is a generation.
// A termination rule says when to stop, such as: a seed matches the target.
