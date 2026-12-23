// Chart:  Input moisture
//         Decision: is moisture above 60 ?
//           Yes: Process: plant pumpkin
//           No:  Process: plant carrot
for (int i = 0; i < 2; i++) {
    int moisture = drone.scan().moisture();
    ________ (moisture ________ 60) {
        drone.plant(Crop.PUMPKIN);
    } ________ {
        drone.plant(Crop.CARROT);
    }
    drone.moveEast();
}
