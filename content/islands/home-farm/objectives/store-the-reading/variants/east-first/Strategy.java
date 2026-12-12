drone.moveEast();
Crop right = drone.harvest();
drone.moveWest();
Crop left = drone.harvest();
drone.plant(right);
drone.moveEast();
drone.plant(left);
