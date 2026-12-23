public class Strategy {
    public String scramble(String pin, int key) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < pin.length(); i++) {
            char c = pin.charAt(i);
            out.append((char) ('0' + (c - '0' + key) ________ ________));
        }
        return out.toString();
    }
}
