public class Main {
    public static void main(String[] args) {
        Counter apples = new Counter("apples");
        Counter pears = new Counter("pears");
        for (int i = 1;
                i <= 2;
                i++) {
            apples.add(i);
        }
        pears.add(5);
        System.out.println(apples.count + " " + pears.count + " " + Counter.created);
    }
}
