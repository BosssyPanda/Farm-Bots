public class Strategy {
    // Mutation changes 1 gene: the method flips the gene at position.
    public int[] mutate(int[] genes, int position) {
        int[] copy = new int[genes.length];
        for (int i = 0; i < genes.length; i++) {
            copy[i] = genes[i];
        }
        copy[position] = /*<edit>*/2/*</edit>*/ - copy[position];
        return copy;
    }
}
