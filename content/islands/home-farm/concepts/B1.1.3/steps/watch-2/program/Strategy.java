for (int row = 0; row < 3; row++) {
    int inRow = 3 - row;
    drone.watch("inRow", inRow);
    for (int i = 0; i < inRow; i++) {
        drone.plant(Crop.CARROT);
        drone.moveEast();
    }
    for (int i = 0; i < inRow; i++) {
        drone.moveWest();
    }
    drone.moveSouth();
}
