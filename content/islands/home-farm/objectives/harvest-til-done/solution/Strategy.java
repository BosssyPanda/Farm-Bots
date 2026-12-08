while (drone.scan().ripe()) {
    drone.harvest();
    drone.moveEast();
}
