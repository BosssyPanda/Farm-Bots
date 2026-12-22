int[][] grid = {{6, 1, 8}, {3, 9, 2}, {5, 4, 7}};
int n = grid.length;
int steps = 0;
for (int row = 0; row < n; row++) {
    for (int col = 0; col < n; col++) {
        steps = steps + 1;
        drone.watch("steps", steps);
        drone.moveEast();
    }
}
// The grid is n by n, so the work is n * n.
drone.watch("n times n", n * n);
