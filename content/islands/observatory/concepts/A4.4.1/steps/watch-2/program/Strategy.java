// village 0 is Hill, 1 is Dale. approved 1 means yes.
int[] village = {1, 0, 0, 1, 0, 1};
int[] approved = {1, 0, 1, 1, 1, 0};
int[] asked = new int[2];
int[] water = new int[2];
for (int i = 0; i < village.length; i++) {
    asked[village[i]]++;
    water[village[i]] = water[village[i]] + approved[i];
    if (approved[i] == 1) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
drone.watch("Hill rate", 100 * water[0] / asked[0]);
drone.watch("Dale rate", 100 * water[1] / asked[1]);
