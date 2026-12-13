int moisture = drone.scan().moisture();
if (moisture /*<edit>*/>=/*</edit>*/ 50) {
    drone.plant(Crop.WHEAT);
}
