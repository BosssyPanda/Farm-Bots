// NOT A is a == 0. The OR gate feeds the AND gate through middle.
for (int a = 0; a <= 1; a++) {
    for (int b = 0; b <= 1; b++) {
        for (int c = 0; c <= 1; c++) {
            boolean middle = b == 1 || c == 1;
            boolean out = a == 0 && middle;
            drone.watch("ABC", "" + a + b + c);
            drone.watch("middle", middle);
            if (out) {
                drone.plant(Crop.WHEAT);
            }
            drone.moveEast();
        }
    }
}
