public class Strategy {
    // Cross-site scripting (XSS): an attacker hides a script, a small program, in text.
    // Other people's browsers run it when a page shows the text. It starts with <script.
    // The guard slides a window along the input.
    // equalsIgnoreCase compares 2 texts and ignores capital and small letters.
    // "<script" has 7 characters, so the window is 7 characters wide.
    public int count(String input) {
        int found = 0;
        for (int i = 0; i + 7 <= input.length(); i++) {
            if (input.substring(i, i + 7).equalsIgnoreCase("<script")) {
                found++;
            }
        }
        return found;
    }
}
