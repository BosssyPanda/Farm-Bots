// 3 shops (rows) and 3 months (columns). Bossy totals each month.
int[][] sales = {{2, 6, 3}, {4, 5, 1}, {1, 4, 2}};
int best = 0;
for (int month = 0; month < 3; month++) {
    int total = 0;
    for (int shop = 0; shop < 3; shop++) {
        total = total + sales[shop][month];
    }
    drone.watch("total", total);
    if (total > best) {
        best = total;
        drone.plant(Crop.PUMPKIN);
    }
    drone.moveEast();
}
