Crop first = drone.harvest();
drone.moveEast();
Crop second = drone.harvest();
drone.plant(first);
drone.moveWest();
drone.plant(second);
