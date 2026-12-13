public class Main {
    static int sumTo(int n) {
        if (n == 0) {
            return 0;
        }
        int rest = sumTo(n - 1);
        return n + rest;
    }

    public static void main(String[] args) {
        int total = sumTo(3);
        System.out.println(total);
    }
}
