public class Strategy {
    public int test() {
        Tank tank = new Tank(10);
        int first = tank.fill(6);
        int second = tank.fill(7);
        return first + second;
    }
}
