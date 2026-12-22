// An algorithm is a set of steps that solves a problem.
// The time complexity of an algorithm is how its number of steps grows with n, the number of items.
// Counting steps is better than timing them, because a timer depends on the machine.
// A 2D array is an array of rows: grid[row][col] reads 1 element.
//   col:   0  1  2
//   row 0: 4  7  2
//   row 1: 9  1  5
// grid.length is the number of rows. grid[row].length is the number of elements in 1 row.
// The inner loop runs in full for each run of the outer loop.
int[][] grid = {{4, 7, 2}, {9, 1, 5}};
int steps = 0;
for (int row = 0; row < grid.length; row++) {
    for (int col = 0; col < grid[row].length; col++) {
        steps = steps + 1;
        drone.watch("element", grid[row][col]);
        drone.watch("steps", steps);
        drone.moveEast();
    }
}
