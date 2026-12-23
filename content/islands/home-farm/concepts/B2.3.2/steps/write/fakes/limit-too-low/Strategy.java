int moisture = drone.scan().moisture();
//<edit>
if (moisture < 20) {
    drone.plant(Crop.WHEAT);
}
//</edit>
