public class Strategy {
    public void run(Drone drone, Farm farm) {
        Tally tally = new Tally();
        Digger digger = new Digger(tally);
        Seeder seeder = new Seeder(tally);
        digger.dig(drone);
        seeder.seed(drone);
        digger.dig(drone);
        seeder.seed(drone);
    }
}
