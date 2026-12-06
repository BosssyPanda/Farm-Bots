public class Main {
    public static void main(String[] args) {
        int count = 0;
        for (int row = 1; row <= 2; row++) {
            for (int col = 1; col <= 3; col++) {
                count = count + row * col;
            }
            System.out.println(row + ": " + count);
        }
    }
}
