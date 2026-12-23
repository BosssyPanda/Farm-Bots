public class LineFence extends Fence {
    private int len;
    public LineFence(int len) { this.len = len; }
    @Override
    public int length() { return len; }
}
