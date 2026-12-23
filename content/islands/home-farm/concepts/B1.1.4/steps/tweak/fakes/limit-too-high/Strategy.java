// Chart:  Input moisture
//         Decision: moisture < 40 ?
//           Yes: Process: plant carrot
//           No:  Process: plant wheat
int moisture = drone.scan().moisture();
if (moisture < /*<edit>*/50/*</edit>*/) {
    drone.plant(Crop.CARROT);
} else {
    drone.plant(Crop.WHEAT);
}
