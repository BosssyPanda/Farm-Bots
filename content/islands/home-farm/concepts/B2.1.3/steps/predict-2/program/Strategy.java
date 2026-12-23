String text = "6.5";
try {
    int number = Integer.parseInt(text);
    drone.moveEast();
    drone.moveEast();
} catch (NumberFormatException e) {
    drone.moveEast();
}
drone.moveEast();
drone.plant(Crop.CARROT);
