// Raise a flag by planting wheat on its tile; leave the tile empty to keep it down.
// (0, 0) water flag: moisture below 30 or temperature above 35.
// (1, 0) range flag: moisture from 30 to 60.
// (2, 0) cool flag: temperature not above 35.
// || means or. && means and. ! means not.
int moisture = farm.moisture()[0];
int temperature = farm.moisture()[1];
// Your turn: replace each false with the test for its flag, 1 line at a time, in this order.
boolean needsWater = false; // moisture below 30 or temperature above 35
boolean inRange = false; // moisture from 30 to 60, where 30 and 60 count
boolean notHot = false; // not (temperature above 35)
if (needsWater) {
    drone.plant(Crop.WHEAT);
}
drone.moveEast();
if (inRange) {
    drone.plant(Crop.WHEAT);
}
drone.moveEast();
if (notHot) {
    drone.plant(Crop.WHEAT);
}
