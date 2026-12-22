import java.io.File;
import java.io.FileNotFoundException;
import java.util.Scanner;

public class Strategy {
    public int sumHarvests() {
        int total = 0;
        try {
            Scanner in = new Scanner(new ________("harvest.txt"));
            while (in.________()) {
                total = total + in.nextInt();
            }
            in.________();
        } catch (FileNotFoundException e) {
            return -1;
        }
        return total;
    }
}
