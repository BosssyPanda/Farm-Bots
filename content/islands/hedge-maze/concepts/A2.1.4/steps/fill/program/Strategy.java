public class Strategy {
    // A port is a number that names a service on a computer. HTTP is the plain web protocol: port 80.
    // HTTPS is HTTP with encryption, which scrambles the data so others cannot read it: port 443.
    public int webPort(boolean secure) {
        int port = ________;
        if (secure) {
            port = ________;
        }
        return ________;
    }
}
