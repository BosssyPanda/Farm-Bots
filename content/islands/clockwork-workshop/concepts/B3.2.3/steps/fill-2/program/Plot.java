public abstract class Plot {
    public abstract int size();
    public int seeds() {
        return size() * 2;
    }
}
