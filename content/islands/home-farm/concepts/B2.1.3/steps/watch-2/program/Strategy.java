String text = "12a";
try {
    drone.plant(Crop.PUMPKIN);
    drone.moveEast();
    int number = Integer.parseInt(text);
    drone.plant(Crop.WHEAT);
    drone.moveEast();
} catch (NumberFormatException e) {
    drone.plant(Crop.CARROT);
}
drone.moveEast();
drone.plant(Crop.CORN);
