import java.io.File;
import java.io.FileNotFoundException;
import java.util.Scanner;

public class Strategy {
    public void run(Drone drone, Farm farm) {
        try {
            Scanner in = new Scanner(new File("harvest.txt"));
            while (in.hasNextInt()) {
                int crates = in.nextInt();
                drone.watch("crates", crates);
                drone.plant(Crop.WHEAT);
                drone.moveEast();
            }
            in.close();
        } catch (FileNotFoundException e) {
            drone.watch("problem", "no file");
        }
    }
}
