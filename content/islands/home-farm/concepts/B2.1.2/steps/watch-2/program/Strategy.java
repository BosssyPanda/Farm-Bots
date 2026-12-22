String order = "CWC";
String made = order.replace("C", "P");
for (int i = 0; i < made.length(); i++) {
    String letter = made.substring(i, i + 1);
    drone.watch("letter", letter);
    if (letter.equals("P")) {
        drone.plant(Crop.PUMPKIN);
    } else {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
