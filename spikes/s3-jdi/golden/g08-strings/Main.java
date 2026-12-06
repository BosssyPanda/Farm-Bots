public class Main {
    public static void main(String[] args) {
        String word = "Panda";
        int len = word.length();
        char first = word.charAt(0);
        String part = word.substring(1, 3);
        int at = word.indexOf("da");
        String loud = word.toUpperCase();
        boolean same = loud.equals("PANDA");
        int vowels = 0;
        for (int i = 0; i < word.length(); i++) {
            if (word.charAt(i) == 'a') {
                vowels++;
            }
        }
        String joined = part + first;
        System.out.println(joined + " " + len + " " + at + " " + same + " " + vowels);
    }
}
