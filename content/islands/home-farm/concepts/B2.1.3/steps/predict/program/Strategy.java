String text = "12";
try {
    int number = Integer.parseInt(text);
    drone.moveEast();
} catch (NumberFormatException e) {
    drone.moveEast();
    drone.moveEast();
}
drone.plant(Crop.CORN);
