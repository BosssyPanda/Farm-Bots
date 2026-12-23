public class Strategy {
    public int test() {
        Seeder[] team = {new Slow(), new Fast(), new Seeder()};
        int total = 0;
        for (int i = 0; i < team.length; i++) {
            total = total + team[i].sow(4);
        }
        return total;
    }
}
