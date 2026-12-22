// Encryption turns plaintext into ciphertext with a key.
// Decryption turns ciphertext back into plaintext. Here: unlock.
// Symmetric encryption: 1 shared key locks and unlocks.
// Asymmetric encryption: a public key locks, and only
// the matching private key unlocks.
// This shift cipher moves each letter key places on.
// place is the letter's number: A is 0, B is 1, up to Z is 25.
// % 26 wraps Z round to A. (char) turns a number into a letter.
String message = "XYZ";
int key = 3;
StringBuilder secret = new StringBuilder();
for (int i = 0; i < message.length(); i++) {
    char c = message.charAt(i);
    int place = c - 'A';
    char locked = (char) ('A' + (place + key) % 26);
    secret.append(locked);
    drone.watch("place", place);
    drone.watch("secret", secret.toString());
    drone.plant(Crop.WHEAT);
    drone.moveEast();
}
