// Raise a flag by planting wheat on its tile; leave the tile empty to keep it down.
// (0, 0) water flag: moisture below 30 or temperature above 35.
// (1, 0) range flag: moisture from 30 to 60.
// (2, 0) cool flag: temperature not above 35.
// Right now this raises all three. Decide each flag from the readings.
// || means or. && means and. ! means not. == means equal. != means not equal.
int moisture = farm.moisture()[0];
int temperature = farm.moisture()[1];
drone.plant(Crop.WHEAT);
drone.moveEast();
drone.plant(Crop.WHEAT);
drone.moveEast();
drone.plant(Crop.WHEAT);
