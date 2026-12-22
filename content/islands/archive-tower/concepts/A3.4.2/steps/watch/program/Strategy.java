// The warehouse adds 1 value for each day and never edits an old day.
// Bossy plants wheat on days with 4 or more sales and moves east after each day.
int[] sales = {3, 5, 2, 6, 4};
int total = 0;
for (int day = 0; day < sales.length; day++) {
    total = total + sales[day];
    if (sales[day] >= 4) {
        drone.plant(Crop.WHEAT);
    }
    drone.watch("day", day);
    drone.watch("value", sales[day]);
    drone.watch("total so far", total);
    drone.moveEast();
}
