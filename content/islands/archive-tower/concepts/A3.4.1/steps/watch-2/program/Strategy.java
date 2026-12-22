// Carrot is spatial, pumpkin is in-memory and wheat is NoSQL.
String[] job = {"photos", "live", "notes", "map"};
for (int i = 0; i < job.length; i++) {
    if (job[i].equals("map")) {
        drone.watch("model", "spatial");
        drone.plant(Crop.CARROT);
    } else if (job[i].equals("live")) {
        drone.watch("model", "in-memory");
        drone.plant(Crop.PUMPKIN);
    } else {
        drone.watch("model", "NoSQL");
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
