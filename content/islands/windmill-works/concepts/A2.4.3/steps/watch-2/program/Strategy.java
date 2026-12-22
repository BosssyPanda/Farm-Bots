String[] names = {"", "Corn", "tea", "hay!"};
for (int n = 0; n < names.length; n++) {
    boolean allowed = true;
    for (int i = 0; i < names[n].length(); i++) {
        char c = names[n].charAt(i);
        if (c < 'a' || c > 'z') {
            allowed = false;
        }
    }
    if (allowed) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
