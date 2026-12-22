public class Strategy {
    // A countermeasure blocks or limits an attack. Input validation is one: check every input
    // before the program uses it.
    // An allow-list names what is permitted and rejects the rest. A block-list names what is banned.
    // charAt(i) gives the char at index i. A char sits in single quotes: 'a' to 'z' are the small letters.
    public boolean letters(String name) {
        for (int i = 0; i < name.length(); i++) {
            char c = name.charAt(i);
            if (c < 'a' || c > 'z') {
                return false;
            }
        }
        return true;
    }

    public void run(Drone drone, Farm farm) {
        if (letters("oats")) {
            drone.plant(Crop.WHEAT);
        }
        drone.moveEast();
        if (letters("r3d")) {
            drone.plant(Crop.WHEAT);
        }
    }
}
