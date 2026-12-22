// The table has 2 shops (rows) and 4 months (columns). Bossy totals each month.
// Wheat grows where a month totals 5 or more.
int[][] sales = {{3, 1, 2, 2}, {2, 5, 1, 4}};
for (int month = 0; month < 4; month++) {
    int total = 0;
    for (int shop = 0; shop < 2; shop++) {
        total = total + sales[shop][month];
    }
    drone.watch("month", month);
    drone.watch("total", total);
    if (total >= 5) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
