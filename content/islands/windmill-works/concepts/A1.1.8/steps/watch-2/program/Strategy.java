String row = "BPPPPC";
StringBuilder packed = new StringBuilder();
int run = 0;
for (int i = 0; i < row.length(); i++) {
    run++;
    if (i == row.length() - 1 || row.charAt(i + 1) != row.charAt(i)) {
        packed.append(run);
        packed.append(row.charAt(i));
        run = 0;
        drone.watch("packed", packed.toString());
        drone.plant(Crop.CORN);
    }
    drone.moveEast();
}
