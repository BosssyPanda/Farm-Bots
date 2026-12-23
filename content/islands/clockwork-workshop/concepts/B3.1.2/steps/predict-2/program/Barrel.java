// +-----------------------------+
// | Barrel                      |
// +-----------------------------+
// | - litres: int               |
// +-----------------------------+
// | + Barrel(litres: int)       |
// | + pour(amount: int): void   |
// | + getLitres(): int          |
// +-----------------------------+
public class Barrel {
    private int litres;
    public Barrel(int litres) { this.litres = litres; }
    public void pour(int amount) { litres = litres - amount; }
    public int getLitres() { return litres; }
}
