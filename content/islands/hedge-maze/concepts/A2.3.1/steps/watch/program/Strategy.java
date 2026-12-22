// 5 addresses stand on tiles 0 to 4. Each has a first and a second number.
// A private address is for use inside 1 network and gets wheat. A public address gets corn.
// 172 is private when the second number is from 16 to 31.
int[] first = {192, 8, 10, 172, 192};
int[] second = {168, 8, 4, 20, 10};
for (int i = 0; i < first.length; i++) {
    boolean inside = false;
    if (first[i] == 10) {
        inside = true;
    }
    if (first[i] == 172 && second[i] >= 16 && second[i] <= 31) {
        inside = true;
    }
    if (first[i] == 192 && second[i] == 168) {
        inside = true;
    }
    if (inside) {
        drone.plant(Crop.WHEAT);
    } else {
        drone.plant(Crop.CORN);
    }
    drone.moveEast();
}
