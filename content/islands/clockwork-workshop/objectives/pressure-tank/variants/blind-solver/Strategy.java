// The farm calls this file. You do not change it.
public class Strategy {
    // Builds a tank and makes one move after another: kind 0 fills it with litres[i], kind 1 drains litres[i].
    // The answer has one entry per move (the litres that really moved), then the level, then 1 if the tank is full, else 0.
    public int[] operate(int capacity, int[] kinds, int[] litres) {
        Tank tank = new Tank(capacity);
        int[] answer = new int[kinds.length + 2];
        for (int i = 0; i < kinds.length; i++) {
            if (kinds[i] == 0) {
                answer[i] = tank.fill(litres[i]);
            } else {
                answer[i] = tank.drain(litres[i]);
            }
        }
        answer[kinds.length] = tank.getLevel();
        if (tank.isFull()) {
            answer[kinds.length + 1] = 1;
        } else {
            answer[kinds.length + 1] = 0;
        }
        return answer;
    }
}
