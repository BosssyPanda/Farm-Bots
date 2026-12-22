public class Strategy {
    public void run(Drone drone, Farm farm) {
        Panel panel = new SmallPanel(); // A Panel variable can hold any subclass. new Panel() would not compile.
        panel.paint(drone); // Abstraction: paint uses area() and does not care how it is worked out.
    }
}
