int moisture = drone.scan().moisture();
// && joins 2 tests: both must be true.
if (moisture > 20 ________ moisture ________ 60) {
    drone.plant(Crop.CORN);
}
