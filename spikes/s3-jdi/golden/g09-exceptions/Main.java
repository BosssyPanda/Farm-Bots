public class Main {
    static int divide(int a, int b) {
        if (b == 0) {
            throw new IllegalArgumentException("b is zero");
        }
        return a / b;
    }

    public static void main(String[] args) {
        int[] divisors = {2, 0};
        int total = 0;
        for (int i = 0; i < divisors.length; i++) {
            try {
                total = total + divide(10, divisors[i]);
            } catch (IllegalArgumentException e) {
                System.out.println("caught: " + e.getMessage());
                total = -1;
            } finally {
                System.out.println("done " + i);
            }
        }
        System.out.println(total);
    }
}
