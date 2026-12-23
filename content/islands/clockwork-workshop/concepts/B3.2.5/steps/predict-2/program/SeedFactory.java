public class SeedFactory {
    public Seed make(int kind) {
        if (kind == 1) { return new Pumpkin(); }
        if (kind == 2) { return new Melon(); }
        return new Seed();
    }
}
