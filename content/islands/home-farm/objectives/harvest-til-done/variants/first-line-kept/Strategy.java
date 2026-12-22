drone.harvest();
drone.moveEast();
while (drone.scan().ripe()) {
    drone.harvest();
    drone.moveEast();
}
