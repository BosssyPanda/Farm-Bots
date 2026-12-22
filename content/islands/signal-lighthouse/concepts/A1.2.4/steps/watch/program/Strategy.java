// A truth table lists the output of a circuit for every row of inputs.
// A circuit is gates joined up: 1 gate's output can feed the next.
// A Boolean expression, such as (a != b) || c == 1, is either true or false.
// 3 inputs make 2 x 2 x 2 = 8 rows, in counting order: 000, 001, 010, 011, 100 ...
// The circuit is (A XOR B) OR C. XOR is true when A and B differ: a != b.
int row = 0;
for (int a = 0; a <= 1; a++) {
    for (int b = 0; b <= 1; b++) {
        for (int c = 0; c <= 1; c++) {
            boolean out = (a != b) || c == 1;
            drone.watch("row", row);
            drone.watch("ABC", "" + a + b + c);
            if (out) {
                drone.plant(Crop.WHEAT);
            }
            drone.moveEast();
            row = row + 1;
        }
    }
}
