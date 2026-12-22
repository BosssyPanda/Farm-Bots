public class Strategy {
    // A vulnerability is a weakness an attacker can use. SQL injection is one: an attacker
    // types SQL marks into a form box. The program glues that text into its query,
    // so part of the text runs as a command. This guard spots 2 marks:
    // a single quote ' and a semicolon ;.
    // indexOf returns the index of the first match, or -1 when there is no match.
    // || means or: true when at least 1 side is true.
    public boolean injection(String input) {
        return input.indexOf("'") >= 0 || input.indexOf(";") >= 0;
    }

    public void run(Drone drone, Farm farm) {
        if (injection("carrot")) {
            drone.plant(Crop.CORN);
        }
        drone.moveEast();
        if (injection("x' OR 1=1")) {
            drone.plant(Crop.CORN);
        }
        drone.moveEast();
        if (injection("a;b")) {
            drone.plant(Crop.CORN);
        }
    }
}
