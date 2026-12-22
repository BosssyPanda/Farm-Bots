public class Strategy {
    // memory holds the program in cells 0 to 3 and data in cells 4 to 7. pc and ac start at 0.
    // An instruction has opcode = ir / 10 and address = ir % 10. Opcode 0 stops, 1 loads ac from
    // the address, 2 adds the value at the address to ac and 3 stores ac at the address.
    // Return the memory after the program stops. {14, 25, 36, 0, 4, 3, 0, 0} gives {14, 25, 36, 0, 4, 3, 7, 0}.
    public int[] runMemory(int[] memory) {
        return memory;
    }

    // Return how many cycles ran. The cycle that fetches the 0 counts. The example returns 4.
    public int cycles(int[] memory) {
        return 0;
    }

    // Return the value of ac after each instruction that ran, in order. HALT is not in the list.
    // The example returns {4, 7, 7}.
    public int[] acTrace(int[] memory) {
        return new int[0];
    }
}
