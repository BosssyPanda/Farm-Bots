import java.io.File;
import java.io.FileNotFoundException;
import java.util.Scanner;

public class Strategy {
    public int firstNumber() {
        try {
            Scanner in = new Scanner(new File("crates.txt"));
            return in.________();
        } catch (________ e) {
            return -1;
        }
    }
}
