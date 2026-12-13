Tile here = drone.scan();
Crop first = here.crop();
drone.harvest();
drone.moveEast();
Crop second = drone.scan().crop();
drone.harvest();
drone.plant(first);
drone.moveWest();
drone.plant(second);
