public class Strategy {
    public boolean hasEnding(String name, String ending) {
        int start = name.length() - ________;
        if (start < 0) {
            return false;
        }
        return name.substring(________, name.length()).________(ending);
    }
}
