int width = farm.width();
int height = farm.height();
int nestedRows = (16 + width - 1) / width;
if (nestedRows > height) {
    nestedRows = height;
}
for (int y = 0; y < nestedRows; y++) {
    for (int x = 0; x < width; x++) {
        drone.plant(Crop.WHEAT);
        if (x < width - 1) {
            if (y % 2 == 0) {
                drone.moveEast();
            } else {
                drone.moveWest();
            }
        }
    }
    if (y < height - 1) {
        drone.moveSouth();
    }
}
int rest = (height - nestedRows) * width;
for (int i = 0; i < rest; i++) {
    drone.plant(Crop.WHEAT);
    if (i < rest - 1) {
        if (i % width == width - 1) {
            drone.moveSouth();
        } else if ((nestedRows + i / width) % 2 == 0) {
            drone.moveEast();
        } else {
            drone.moveWest();
        }
    }
}
