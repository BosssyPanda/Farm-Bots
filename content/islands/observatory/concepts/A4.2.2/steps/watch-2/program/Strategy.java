int[] temp = {20, 20, 25, 22, 22, 27};
int[] harvest = {10, 13, 18, 15, 16, 22};
int agree = 0;
for (int i = 1; i < temp.length; i++) {
    int tempChange = temp[i] - temp[i - 1];
    int harvestChange = harvest[i] - harvest[i - 1];
    // A change of 0 times anything is 0, and 0 is not above 0.
    if (tempChange * harvestChange > 0) {
        drone.plant(Crop.WHEAT);
        agree++;
    }
    drone.watch("agree", agree);
    drone.moveEast();
}
