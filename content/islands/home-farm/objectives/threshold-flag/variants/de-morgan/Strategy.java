int moisture = farm.moisture()[0];
int temperature = farm.moisture()[1];
boolean hot = temperature > 35;
boolean needsWater = !(moisture >= 30 && !hot);
boolean inRange = !(moisture < 30 || moisture > 60);
boolean notHot = temperature <= 35;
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
