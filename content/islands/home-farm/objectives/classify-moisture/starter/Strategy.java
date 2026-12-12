// Plant on (0, 0), (1, 0) and (2, 0), each by its own moisture:
// below 30 a carrot, from 30 to 69 wheat, 70 or more corn.
// Right now this plants wheat on (0, 0) whatever the moisture.
// Decide by the reading, then do the same for the next two tiles.
int moisture = drone.scan().moisture();
drone.plant(Crop.WHEAT);
