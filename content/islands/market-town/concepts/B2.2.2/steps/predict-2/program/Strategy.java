public class Strategy {
    public int check(int[] sizes) {
        sizes[0] = sizes[2];
        sizes[2] = 5;
        return sizes[0] + sizes[1] + sizes[2];
    }
}
