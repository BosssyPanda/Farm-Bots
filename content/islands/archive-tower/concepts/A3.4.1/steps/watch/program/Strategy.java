// Each job gets the crop of the database type that suits it.
// Crops: carrot is spatial, pumpkin is in-memory, wheat is NoSQL and corn is cloud.
String[] job = {"map", "shop", "live", "hosted"};
for (int i = 0; i < job.length; i++) {
    String model = "cloud";
    Crop crop = Crop.CORN;
    if (job[i].equals("map")) {
        model = "spatial";
        crop = Crop.CARROT;
    } else if (job[i].equals("shop")) {
        model = "NoSQL";
        crop = Crop.WHEAT;
    } else if (job[i].equals("live")) {
        model = "in-memory";
        crop = Crop.PUMPKIN;
    }
    drone.watch("model", model);
    drone.plant(crop);
    drone.moveEast();
}
