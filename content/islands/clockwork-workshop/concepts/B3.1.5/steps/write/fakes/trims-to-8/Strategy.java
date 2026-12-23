public class Strategy {
    public int[] test(int first, int second) {
        Tank tank = new Tank();
        tank.drain(first);
        int removed = tank.drain(second);
        return new int[] {removed, tank.getLevel()};
    }
}
