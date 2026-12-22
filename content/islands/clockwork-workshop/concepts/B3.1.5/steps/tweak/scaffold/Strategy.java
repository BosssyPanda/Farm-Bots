public class Strategy {
    public int test(int litres) {
        Tank tank = new Tank(10);
        return tank.fill(litres);
    }
}
