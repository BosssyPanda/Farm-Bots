public class Strategy {
    public boolean test() {
        Tank tank = new Tank();
        tank.fill(-3);
        tank.fill(10);
        return tank.isFull();
    }
}
