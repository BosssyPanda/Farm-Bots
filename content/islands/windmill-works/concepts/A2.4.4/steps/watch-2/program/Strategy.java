String message = "SKY";
int key = 2;
StringBuilder secret = new StringBuilder();
for (int i = 0; i < message.length(); i++) {
    int moved = message.charAt(i) - 'A' + key;
    secret.append((char) ('A' + moved % 26));
    drone.watch("moved", moved);
    drone.watch("secret", secret.toString());
    if (moved >= 26) {
        drone.plant(Crop.CORN);
    }
    drone.moveEast();
}
