// A program of 6 lines has an error on line 3. Lines count from 0.
// An interpreter translates and runs 1 line at a time.
// A compiler translates all lines first, finds the error and runs nothing.
// Bossy moves 1 tile for each line. Wheat marks a line that ran.
int lines = 6;
int errorLine = 3;
int ran = 0;
for (int line = 0; line < lines; line++) {
    if (line < errorLine) {
        ran++;
        drone.plant(Crop.WHEAT);
    }
    drone.watch("line", line);
    drone.watch("ran", ran);
    drone.moveEast();
}
