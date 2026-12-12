int score = farm.moisture()[0];
char grade = 'F';
if (score >= 90) {
    grade = 'A';
} else if (score >= 80) {
    grade = 'B';
} else if (score >= 70) {
    grade = 'C';
}
if (grade == 'A') {
    drone.plant(Crop.PUMPKIN);
}
if (grade == 'B') {
    drone.plant(Crop.CORN);
}
if (grade == 'C') {
    drone.plant(Crop.WHEAT);
}
drone.moveEast();
if (grade == 'A' || grade == 'B') {
    drone.harvest();
}
