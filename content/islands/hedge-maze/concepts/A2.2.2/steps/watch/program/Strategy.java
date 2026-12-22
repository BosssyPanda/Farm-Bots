// A name server keeps a table: names[i] belongs to addresses[i]. The asked name is 2.
// An address is a tile on the field. Bossy walks to the address of the asked name.
int[] names = {5, 2, 8, 3};
int[] addresses = {6, 3, 1, 7};
int asked = 2;
for (int i = 0; i < names.length; i++) {
    drone.watch("name", names[i]);
    if (names[i] == asked) {
        drone.watch("address", addresses[i]);
        for (int step = 0; step < addresses[i]; step++) {
            drone.moveEast();
        }
        drone.plant(Crop.WHEAT);
    }
}
