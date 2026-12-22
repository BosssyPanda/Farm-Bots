int[] history = {4, 6, 3, 0, 0};
int days = 3;
// A new day goes in the next free place. The old days stay as they were.
history[days] = 8;
days = days + 1;
for (int day = 0; day < days; day++) {
    drone.watch("day", day);
    drone.watch("value", history[day]);
    if (day == days - 1) {
        drone.plant(Crop.PUMPKIN);
    } else {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
