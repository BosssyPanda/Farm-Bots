// Unsupervised learning has no labels: the program finds groups by itself.
// Clustering puts alike points in the same group. k is the number of groups.
// Here k is 2. A centre is the middle of a group. The centres are 1 and 8.
// k-means is a way to cluster. In the assign part, each point joins the group of its nearest centre.
// Group 0 belongs to centre 0, and group 1 to centre 1.
// Math.abs drops the sign of a gap: Math.abs(2 - 8) is 6.
int[] points = {2, 9, 4};
int[] centres = {1, 8};
// new int[...] makes an array with 1 element for each point, all 0 at first.
int[] groups = new int[points.length];
for (int i = 0; i < points.length; i++) {
    // best is the index of the nearest centre so far.
    int best = 0;
    for (int c = 1; c < centres.length; c++) {
        if (Math.abs(points[i] - centres[c]) < Math.abs(points[i] - centres[best])) {
            best = c;
        }
    }
    groups[i] = best;
    drone.watch("point", points[i]);
    drone.watch("group", groups[i]);
    drone.moveEast();
}
