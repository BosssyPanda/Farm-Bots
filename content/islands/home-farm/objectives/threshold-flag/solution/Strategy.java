int[] readings = farm.moisture();
int moisture = readings[0];
int temperature = readings[1];
boolean needsWater = moisture < 30 || temperature > 35;
boolean inRange = moisture >= 30 && moisture <= 60;
boolean notHot = !(temperature > 35);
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
