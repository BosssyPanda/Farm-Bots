public class Strategy {
    public int total(int minutes) {
        Tool[] rack = {new Hammer(), new Saw()};
        return rack[0].work(minutes) + rack[1].work(minutes);
    }
}
