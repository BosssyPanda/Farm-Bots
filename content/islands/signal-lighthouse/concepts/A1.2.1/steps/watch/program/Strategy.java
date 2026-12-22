// Decimal, the numbers you know, is base 10. A base is how many digits a system uses.
// Binary is base 2: it uses only 0 and 1. Each binary digit is a bit.
// A place value is what a digit's place is worth: 1, 2, 4, 8 and so on.
// Tile 0 is worth 1, tile 1 is worth 2, tile 2 is worth 4, tile 3 is worth 8.
int rest = 10;
String bits = "";
while (rest > 0) {
    int bit = rest % 2;
    bits = bit + bits;
    drone.watch("bits", bits);
    if (bit == 1) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
    rest = rest / 2;
}
