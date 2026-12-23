public class Silo {
    private int cap;
    private int grain;
    public Silo(int cap, int grain) {
        this.cap = cap;
        this.grain = grain;
    }
    public int room() {
        return cap - grain;
    }
}
