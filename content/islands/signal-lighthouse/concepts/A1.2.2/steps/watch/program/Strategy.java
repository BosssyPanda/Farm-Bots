// Unicode is a table that gives each character a code number. A is 65, B is 66.
// A whole number is stored in binary: more bits hold bigger numbers.
// A byte is 8 bits, so it holds 0 to 255. English letters fit in 1 byte. Many other Unicode codes need more.
// Sound is stored as samples: numbers measured thousands of times a second.
String word = "Dog";
String codes = "";
for (int i = 0; i < word.length(); i++) {
    int code = (int) word.charAt(i);
    char back = (char) code;
    if (i > 0) {
        codes = codes + " ";
    }
    codes = codes + code;
    drone.watch("codes", codes);
    drone.watch("back", "" + back);
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
