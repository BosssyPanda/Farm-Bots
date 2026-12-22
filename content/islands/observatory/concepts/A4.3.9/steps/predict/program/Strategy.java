// new int[4][5] is a grid of 4 rows and 5 columns, all 0.
int[][] field = new int[4][5];
int[][] kernel = new int[3][3];
// The kernel stays inside the field's edges.
int rows = field.length - kernel.length + 1;
int cols = field[0].length - kernel.length + 1;
int[][] map = new int[rows][cols];
drone.watch("cells", rows * cols);
