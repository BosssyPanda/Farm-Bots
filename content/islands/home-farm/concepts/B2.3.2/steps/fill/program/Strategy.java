int moisture = drone.scan().moisture();
if (moisture > 20 ________ moisture ________ 60) {
    drone.plant(Crop.CORN);
}
