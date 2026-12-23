public class Strategy {
    public String split(int minutes) {
        int hours = minutes ________ 60;
        int rest = minutes ________ 60;
        return hours + " hours and " + rest + " minutes";
    }
}
