int moisture = drone.scan().moisture();
//<edit>
if (moisture <= 39) {
    drone.plant(Crop.WHEAT);
}
//</edit>
