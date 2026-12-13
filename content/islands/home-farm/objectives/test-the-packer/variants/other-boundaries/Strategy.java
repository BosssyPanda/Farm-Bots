public class Strategy {
    // Return 1 to 8 tests for packs of this size, separated by single spaces, each written crops:packs.
    // For size 4, "0:0 3:0 4:1" holds three tests: 0 crops make 0 packs, 3 make 0, 4 make 1.
    public String tests(int size) {
        int almostTwo = 2 * size - 1;
        int three = 3 * size;
        int threeAndOne = 3 * size + 1;
        int most = 10 * size;
        return "0:0 " + almostTwo + ":1 " + three + ":3 " + threeAndOne + ":3 " + size + ":1 " + most + ":10";
    }
}
