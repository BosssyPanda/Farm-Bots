String text = "4x";
try {
    int number = Integer.parseInt(text);
    drone.plant(Crop.WHEAT);
} catch (NumberFormatException e) {
    drone.plant(Crop.CARROT);
}
drone.moveEast();
drone.plant(Crop.CORN);
