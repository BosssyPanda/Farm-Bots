while (drone.x() < farm.width() - 1) {
    drone.harvest();
    drone.moveEast();
}
drone.harvest();
