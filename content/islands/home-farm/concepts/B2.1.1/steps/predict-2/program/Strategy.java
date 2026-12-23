Crop old = drone.harvest();
drone.plant(Crop.WHEAT);
drone.moveEast();
Crop other = drone.harvest();
drone.moveEast();
drone.plant(old);
drone.moveEast();
drone.plant(other);
