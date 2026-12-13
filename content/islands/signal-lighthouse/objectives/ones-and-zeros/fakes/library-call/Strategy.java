public class Strategy {
    // Lets the library do every conversion instead of working with place values.
    public String toBinary(int number) {
        return Integer.toBinaryString(number);
    }

    public int fromBinary(String bits) {
        return Integer.parseInt(bits, 2);
    }

    public String toHex(int number) {
        return Integer.toHexString(number);
    }

    public int fromHex(String hex) {
        return Integer.parseInt(hex, 16);
    }
}
