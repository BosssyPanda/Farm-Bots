public class Strategy {
    // machinesNeeded returns how many machines of machineGb GB hold dataGb GB of data.
    // A cloud platform adds a machine when the room runs out. The count starts too low.
    public int machinesNeeded(int dataGb, int machineGb) {
        int machines = /*<edit>*/0/*</edit>*/;
        int room = machineGb;
        while (room < dataGb) {
            machines++;
            room = room + machineGb;
        }
        return machines;
    }
}
