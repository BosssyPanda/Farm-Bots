public class Main {
    public static void main(String[] args) {
        int total = 0;
        for (int i = 1; i <= 3; i++) {
            total = total + i;
        }
        int n = 3;
        while (n > 0) {
            n = n - 2;
        }
        int k = 0;
        do {
            k = k + 5;
        } while (k < 10);
        System.out.println(total + " " + n + " " + k);
    }
}
