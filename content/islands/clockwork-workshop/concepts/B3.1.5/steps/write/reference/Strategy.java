public class Strategy {
    public int[] test(int litres) {
        Tank tank = new Tank();
        int removed = tank.drain(litres);
        return new int[] {removed, tank.getLevel()};
    }
}
