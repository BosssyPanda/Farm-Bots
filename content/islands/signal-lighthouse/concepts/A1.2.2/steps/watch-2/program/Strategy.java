String word = "cat";
String shifted = "";
for (int i = 0; i < word.length(); i++) {
    int code = (int) word.charAt(i);
    char next = (char) (code + 1);
    shifted = shifted + next;
    drone.watch("code", code);
    drone.watch("shifted", shifted);
    drone.plant(Crop.CARROT);
    drone.moveEast();
}
