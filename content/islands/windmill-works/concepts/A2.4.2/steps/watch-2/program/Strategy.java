// O'Neil is a harmless name. 5 OR 1=1 is an attack.
String[] inputs = {"O'Neil", "5 OR 1=1", "melon", "DROP;"};
for (int i = 0; i < inputs.length; i++) {
    String input = inputs[i];
    boolean attack = input.indexOf("'") >= 0 || input.indexOf(";") >= 0;
    if (attack) {
        drone.plant(Crop.CORN);
    } else {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
