import java.io.File;
import java.io.FileNotFoundException;
import java.util.Scanner;
public class Strategy {
    public void run(Drone drone, Farm farm) {
        try {
            Scanner in = new Scanner(new File("stock.txt"));
            while (in.hasNextInt()) {
                drone.watch("number", in.nextInt());
                drone.plant(Crop.CARROT);
                drone.moveEast();
            }
            // The loop stopped: the next item is a word, so hasNextInt is false.
            drone.watch("more numbers", in.hasNextInt());
            drone.plant(Crop.PUMPKIN);
            in.close();
        } catch (FileNotFoundException e) {
            drone.watch("problem", "no file");
        }
    }
}
