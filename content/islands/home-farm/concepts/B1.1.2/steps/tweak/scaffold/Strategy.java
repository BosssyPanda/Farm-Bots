public class Strategy {
    public int pickTime(int rows) {
        return rows * 4;
    }

    public int packTime(int rows) {
        return rows + 6;
    }

    public int totalTime(int rows) {
        return pickTime(rows) + /*<edit>*/pickTime/*</edit>*/(rows);
    }
}
