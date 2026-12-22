public class Strategy {
    // decode splits instruction ir into its opcode. 14 means opcode 1 and address 4.
    // The opcode is the tens digit of ir.
    public int opcodeOf(int ir) {
        return ir / /*<edit>*/10/*</edit>*/;
    }
}
