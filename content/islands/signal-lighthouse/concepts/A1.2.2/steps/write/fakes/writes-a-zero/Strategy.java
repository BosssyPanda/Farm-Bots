public class Strategy {
    public String bitsOf(int code) {
        String bits = "";
        int place = 128;
        while (place >= 1) {
            if (code >= place) {
                //<edit>
                bits = bits + "0";
                code = code - place;
                //</edit>
            } else {
                bits = bits + "0";
            }
            place = place / 2;
        }
        return bits;
    }
}
