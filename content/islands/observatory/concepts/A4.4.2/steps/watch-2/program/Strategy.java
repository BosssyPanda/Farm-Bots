// A technology has 3 users and doubles them each year.
int users = 3;
int years = 0;
while (users <= 100) {
    drone.watch("year", years);
    drone.watch("users", users);
    drone.plant(Crop.PUMPKIN);
    drone.moveEast();
    users = users * 2;
    years++;
}
drone.watch("years until review", years);
