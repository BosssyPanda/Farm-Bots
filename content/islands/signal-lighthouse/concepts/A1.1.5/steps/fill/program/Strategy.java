public class Strategy {
    // The fetch phase: pc goes to mar and the address bus carries it to memory.
    // The data bus brings the instruction back into mdr, and it is copied to ir.
    public int fetch(int[] memory, int pc) {
        int mar = ________;
        int mdr = memory[________];
        int ir = ________;
        return ir;
    }
}
