public class Strategy {
    // Other threats to know: phishing (a fake message that tricks a person),
    // malware (harmful software), distributed denial of service, DDoS (a flood of
    // requests from many machines that keeps real users out),
    // man in the middle (an attacker reads or changes messages), unpatched software
    // (known flaws left open), insecure protocols (data sent as plain text)
    // and a zero-day flaw (a flaw the maker does not know yet).
    public boolean script(String input) {
        for (int i = 0; i + 7 ________ input.length(); i++) {
            if (input.substring(i, i + ________).________("<script")) {
                return true;
            }
        }
        return false;
    }
}
