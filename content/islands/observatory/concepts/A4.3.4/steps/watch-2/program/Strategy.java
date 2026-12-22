int[] points = {12, 3, 25, 14, 1};
int[] centres = {2, 13, 24};
for (int i = 0; i < points.length; i++) {
    int best = 0;
    for (int c = 1; c < centres.length; c++) {
        if (Math.abs(points[i] - centres[c]) < Math.abs(points[i] - centres[best])) {
            best = c;
        }
    }
    drone.watch("point", points[i]);
    drone.watch("group", best);
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
