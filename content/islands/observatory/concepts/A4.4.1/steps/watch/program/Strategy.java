// A rule learned from past answers decides who gets water. Most examples came from Hill.
// village 0 is Hill, 1 is Dale. approved 1 means yes. A fair rule gives similar rates.
int[] village = {0, 0, 1, 0, 0, 0, 1, 0};
int[] approved = {1, 1, 0, 1, 1, 0, 1, 1};
int hillAsked = 0;
int hillWater = 0;
int daleAsked = 0;
int daleWater = 0;
for (int i = 0; i < village.length; i++) {
    if (village[i] == 0) {
        hillAsked++;
        hillWater = hillWater + approved[i];
    } else {
        daleAsked++;
        daleWater = daleWater + approved[i];
    }
    if (approved[i] == 1) {
        drone.plant(Crop.WHEAT);
    }
    drone.watch("Hill yes", hillWater);
    drone.watch("Dale yes", daleWater);
    drone.moveEast();
}
drone.watch("Hill rate", 100 * hillWater / hillAsked);
drone.watch("Dale rate", 100 * daleWater / daleAsked);
