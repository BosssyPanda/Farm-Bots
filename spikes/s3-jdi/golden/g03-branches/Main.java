public class Main {
    public static void main(String[] args) {
        int[] scores = {95, 72, 40};
        for (int i = 0; i < scores.length; i++) {
            int s = scores[i];
            String grade;
            if (s >= 90) {
                grade = "A";
            } else if (s >= 70) {
                grade = "B";
            } else if (s >= 50) {
                grade = "C";
            } else {
                grade = "F";
            }
            System.out.println(s + " " + grade);
        }
    }
}
