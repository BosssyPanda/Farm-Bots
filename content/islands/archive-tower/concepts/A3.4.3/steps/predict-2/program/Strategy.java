int[][] sales = {{1, 2, 2}, {4, 3, 5}, {2, 1, 3}};
for (int shop = 0; shop < sales.length; shop++) {
    int total = 0;
    for (int month = 0; month < sales[shop].length; month++) {
        total = total + sales[shop][month];
    }
    if (total > 9) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
