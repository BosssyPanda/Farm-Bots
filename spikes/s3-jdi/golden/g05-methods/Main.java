public class Main {
    static int square(int x) {
        int result = x * x;
        return result;
    }

    static int firstNegative(int[] values) {
        for (int i = 0; i < values.length; i++) {
            if (values[i] < 0) {
                return i;
            }
        }
        return -1;
    }

    public static void main(String[] args) {
        int a = 3;
        int b = square(a) + 1;
        int[] data = {4, -2, 7};
        int where = firstNegative(data);
        System.out.println(b + " " + where);
    }
}
