public class Strategy {
    public String tests(int size) {
        String plan = "0:0";
        plan = plan + " " + (size - 1) + ":0";
        plan = plan + " " + size + ":1";
        plan = plan + " " + (size + 1) + ":1";
        if (size == 2) {
            plan = plan + " " + (5 * size) + ":5";
        } else {
            plan = plan + " " + (2 * size - 1) + ":1";
        }
        plan = plan + " " + (2 * size) + ":2";
        plan = plan + " " + (10 * size - 1) + ":9";
        plan = plan + " " + (10 * size) + ":10";
        return plan;
    }
}
