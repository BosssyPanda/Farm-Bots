public class Strategy {
    public int test() {
        Pantry pantry = new Pantry();
        pantry.put(8);
        pantry.put(9);
        pantry.put(5);
        return pantry.first() * 10 + pantry.howMany();
    }
}
