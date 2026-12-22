public class Strip {
    private Crop left;
    private Crop right;
    // 2 parameters: the arguments of new fill them in order.
    public Strip(Crop left, Crop right) {
        this.left = left;
        this.right = right;
    }
    public void sow(Drone drone) {
        drone.plant(left);
        drone.moveEast();
        drone.plant(right);
        drone.moveEast();
    }
}
