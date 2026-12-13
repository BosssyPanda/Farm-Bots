// Chart:  Input moisture
//         Decision: moisture < 50 ?
//           Yes: Process: plant wheat
//           No:  Process: plant corn
int moisture = drone.scan().moisture();
if (moisture < 50) {
    drone.plant(Crop.WHEAT);
} else {
    drone.plant(Crop.CORN);
}
