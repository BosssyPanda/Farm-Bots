int moisture = drone.scan().moisture();
// && joins 2 tests: both must be true.
if (moisture > 30 ________ moisture ________ 70) {
    drone.plant(Crop.WHEAT);
}
