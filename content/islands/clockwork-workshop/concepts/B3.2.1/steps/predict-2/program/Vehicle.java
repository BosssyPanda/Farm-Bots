public class Vehicle {
    protected int speed;
    public Vehicle(int speed) { this.speed = speed; }
    public int distance(int hours) { return speed * hours; }
}
