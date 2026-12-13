String order = "WWCW";
int at = /*<edit>*/0/*</edit>*/;
String letter = order.substring(at, at + 1);
if (letter.equals("C")) {
    drone.plant(Crop.CORN);
} else {
    drone.plant(Crop.WHEAT);
}
