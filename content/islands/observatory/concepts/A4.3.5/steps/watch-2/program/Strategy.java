int[][] baskets = {{2, 3}, {}, {3, 4, 2}, {3}, {2, 4}, {3, 2}};
for (int i = 0; i < baskets.length; i++) {
    boolean has2 = false;
    boolean has3 = false;
    for (int j = 0; j < baskets[i].length; j++) {
        has2 = has2 || baskets[i][j] == 2;
        has3 = has3 || baskets[i][j] == 3;
    }
    if (has2 && has3) {
        drone.plant(Crop.CORN);
    }
    drone.moveEast();
}
