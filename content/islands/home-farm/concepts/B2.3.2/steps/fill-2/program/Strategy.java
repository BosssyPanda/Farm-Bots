int moisture = drone.scan().moisture();
if (moisture > 30 ________ moisture ________ 70) {
    drone.plant(Crop.WHEAT);
}
