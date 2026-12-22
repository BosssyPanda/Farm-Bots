// The sensor on (0, 0) shows a number. Plant one wheat for each of its digits,
// in row 0 from (0, 0) east.
// This plants one wheat, whatever the number: repeat while digits are left.
// while (test) { } repeats its lines
// as long as the test is true.
int number = drone.scan().moisture();
drone.plant(Crop.WHEAT);
