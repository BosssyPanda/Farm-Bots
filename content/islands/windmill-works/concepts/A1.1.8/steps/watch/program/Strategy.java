// Compression stores data in fewer symbols. Lossless compression
// can restore every original symbol. Lossy compression drops
// some detail for good, as a JPEG picture does.
// Run-length encoding is lossless. A run is a stretch of the same
// letter. It is stored as its length, then the letter: WWWCC is 3W2C.
// row.charAt(i) is the letter at index i.
// A StringBuilder is text that can grow. append adds to its end.
// toString() returns its text as a String.
String row = "WWWCC";
StringBuilder packed = new StringBuilder();
int count = 0;
for (int i = 0; i < row.length(); i++) {
    count++;
    // A run ends at the last index, or when the next letter differs (|| means or, != means not equal).
    if (i == row.length() - 1 || row.charAt(i + 1) != row.charAt(i)) {
        packed.append(count);
        packed.append(row.charAt(i));
        count = 0;
        drone.watch("packed", packed.toString());
        drone.plant(Crop.CORN);
    } else {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
