public class Main {
    public static void main(String[] args) {
        int points = 0;
        for (int day = 1; day <= 3; day++) {
            switch (day) {
                case 1:
                    points = points + 10;
                    break;
                case 2:
                    points = points + 20;
                case 3:
                    points = points + 30;
                    break;
                default:
                    points = -1;
            }
        }
        System.out.println(points);
    }
}
