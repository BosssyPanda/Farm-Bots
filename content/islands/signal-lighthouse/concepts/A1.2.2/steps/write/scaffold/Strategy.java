public class Strategy {
    public String bitsOf(int code) {
        String bits = "";
        int place = 128;
        while (place >= 1) {
            if (code >= place) {
                //<edit>
                // Write 2 lines: add "1" to bits, then take place away from code.
                //</edit>
            } else {
                bits = bits + "0";
            }
            place = place / 2;
        }
        return bits;
    }
}
