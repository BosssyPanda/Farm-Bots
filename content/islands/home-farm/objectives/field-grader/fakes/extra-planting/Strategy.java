if (farm.height() > 1) {
    drone.moveSouth();
    drone.plant(Crop.WHEAT);
    drone.moveNorth();
}
int score = farm.moisture()[0];
String grade;
if (score >= 90) {
    grade = "A";
} else if (score >= 80) {
    grade = "B";
} else if (score >= 70) {
    grade = "C";
} else {
    grade = "F";
}
if (grade.equals("A")) {
    drone.plant(Crop.PUMPKIN);
} else if (grade.equals("B")) {
    drone.plant(Crop.CORN);
} else if (grade.equals("C")) {
    drone.plant(Crop.WHEAT);
}
if (grade.equals("A") || grade.equals("B")) {
    drone.moveEast();
    drone.harvest();
}
