public class AnimalFactory {
    public ________ make(int kind) {
        if (kind == ________) {
            return new Hen();
        }
        return new Animal();
    }
}
