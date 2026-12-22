// A technology has 3 users and gains 4 each year. Above 20 users its rules need a review.
// Bossy plants a pumpkin for each year and moves east.
int users = 3;
int years = 0;
while (users <= 20) {
    drone.watch("year", years);
    drone.watch("users", users);
    drone.plant(Crop.PUMPKIN);
    drone.moveEast();
    users = users + 4;
    years++;
}
drone.watch("years until review", years);
