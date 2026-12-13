public class Strategy {
    public int countA(String name) {
        int count = 0;
        for (int i = 0; i < name.length(); i++) {
            //<edit>
            String letter = name.substring(i, i + 1);
            //</edit>
            if (letter.equals("A")) {
                count++;
            }
        }
        return count;
    }
}
