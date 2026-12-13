int moisture = drone.scan().moisture();
//<edit>
if (moisture < 40) {
    drone.plant(Crop.WHEAT);
}
//</edit>
