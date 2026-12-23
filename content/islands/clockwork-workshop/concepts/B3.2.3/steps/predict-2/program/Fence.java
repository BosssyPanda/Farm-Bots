public abstract class Fence {
    public abstract int length();
    public int posts() { return length() / 2 + 1; }
}
