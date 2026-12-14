Crop first = drone.harvest();
drone.moveEast();
Crop second = drone.harvest();
drone.moveEast();
drone.plant(second);
drone.moveEast();
drone.plant(first);
