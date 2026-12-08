Crop picked = drone.harvest();
while (picked != Crop.NONE) {
    drone.moveEast();
    picked = drone.harvest();
}
