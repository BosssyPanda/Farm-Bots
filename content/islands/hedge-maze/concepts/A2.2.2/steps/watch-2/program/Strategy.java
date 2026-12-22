int[] names = {4, 9, 1, 6};
int[] addresses = {2, 8, 5, 3};
int asked = 7;
int answer = -1;
for (int i = 0; i < names.length; i++) {
    if (names[i] == asked) {
        answer = addresses[i];
        drone.plant(Crop.WHEAT);
    } else {
        drone.plant(Crop.CARROT);
    }
    drone.moveEast();
}
drone.watch("answer", answer);
