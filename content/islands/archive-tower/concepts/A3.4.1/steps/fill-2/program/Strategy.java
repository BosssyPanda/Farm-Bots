public class Strategy {
    public int ticksFor(String model, int count) {
        int perRead = 4;
        if (model.equals("in-memory")) {
            perRead = 1;
        } else if (model.equals(________)) {
            perRead = 5;
        }
        return perRead * ________;
    }
}
