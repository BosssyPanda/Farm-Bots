public class Strategy {
    // Other defences: encryption in transit (TLS/SSL, with a certificate that proves a site is real),
    // a VPN (an encrypted tunnel), a firewall (rules that filter traffic), intrusion detection
    // (spots suspicious traffic) and prevention (blocks it), email filtering and software updates.
    // Multi-factor authentication asks for 2 or more proofs, such as a password and a phone code.
    // ! means not: !ok is true when ok is false. A bad char ends the check with false.
    public boolean validName(String name) {
        if (name.length() < 3 || name.length() > 12) {
            return false;
        }
        for (int i = 0; i < name.length() - 2; i++) {
            char c = name.charAt(i);
            boolean ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9');
            if (!ok) {
                return false;
            }
        }
        return true;
    }
}
