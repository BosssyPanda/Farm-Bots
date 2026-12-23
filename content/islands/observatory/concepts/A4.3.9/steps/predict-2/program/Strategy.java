int[][] picture = new int[6][8];
int[][] kernel = new int[2][3];
int mapRows = picture.length - kernel.length + 1;
int mapCols = picture[0].length - kernel[0].length + 1;
int[][] featureMap = new int[mapRows][mapCols];
drone.watch("cells", mapRows * mapCols);
