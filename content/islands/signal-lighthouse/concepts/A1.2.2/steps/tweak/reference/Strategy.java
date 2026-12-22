public class Strategy {
    public int imageBytes(int width, int height, int colours) {
        // bits is how many bits 1 pixel needs. 2 colours need 1 bit, 4 colours need 2 bits.
        // reach is how many colours bits can count: 1 bit counts 2, 2 bits count 4.
        int bits = 1;
        int reach = 2;
        while (reach < colours) {
            reach = reach * 2;
            bits = bits + 1;
        }
        int totalBits = width * height * bits;
        return (totalBits + /*<edit>*/7/*</edit>*/) / 8;
    }
}
