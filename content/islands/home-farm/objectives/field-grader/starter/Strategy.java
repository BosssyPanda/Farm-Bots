// Grade the score: 90 or more is an A, 80 or more a B, 70 or more a C, anything lower an F.
// Plant on (0, 0) by grade: a pumpkin for an A, corn for a B, wheat for a C, nothing for an F.
// Then, for an A or a B only, move east and harvest the crop on (1, 0).
int score = farm.moisture()[0];
String grade = "F";
// Your turn: write an if, else if, else ladder that sets grade. Test the highest grade first:
// score 90 or more gives "A", then 80 or more gives "B", then 70 or more gives "C", else "F".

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
