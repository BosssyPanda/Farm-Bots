String name = "CORN";
for (int i = 0; i < name.length(); i++) {
    String letter = name.substring(i, i + 1);
    drone.watch("letter", letter);
    drone.plant(Crop.CORN);
    drone.moveEast();
}
