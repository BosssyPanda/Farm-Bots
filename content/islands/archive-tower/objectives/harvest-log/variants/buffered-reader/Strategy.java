import java.io.BufferedReader;
import java.io.FileReader;
import java.io.FileNotFoundException;
import java.io.FileWriter;
import java.io.IOException;

public class Strategy {
    // The file named by fileName holds one harvest on each line: the number of crates it filled.
    // Add the numbers up, add 1 line "Total: " and the total to the end of log.txt, and return the total.
    // If the file is not in the folder, write nothing and return -1.
    public int logHarvest(String fileName) {
        int total = 0;
        try {
            BufferedReader in = new BufferedReader(new FileReader(fileName));
            String line = in.readLine();
            while (line != null) {
                total = total + Integer.parseInt(line.trim());
                line = in.readLine();
            }
            in.close();
        } catch (FileNotFoundException e) {
            return -1;
        } catch (IOException e) {
            return -1;
        }
        try {
            FileWriter out = new FileWriter("log.txt", true);
            out.write("Total: " + total + "\n");
            out.close();
        } catch (IOException e) {
            return -1;
        }
        return total;
    }
}
