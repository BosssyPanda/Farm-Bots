// +--------------------+
// | Gear               |
// +--------------------+
// | - teeth: int       |
// +--------------------+
// | + Gear(teeth: int) |
// | + getTeeth(): int  |
// +--------------------+
public class Gear {
    private int teeth;             // - teeth: int. An attribute is a field. Java puts the type first.
    public Gear(int teeth) {       // + Gear(teeth: int). A constructor has the class name.
        this.teeth = teeth;
    }
    public int getTeeth() {        // + getTeeth(): int. A getter returns an attribute. : int is the return type.
        return teeth;
    }
}
