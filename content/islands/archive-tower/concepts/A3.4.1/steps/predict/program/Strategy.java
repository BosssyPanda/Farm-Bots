public class Strategy {
    // modelFor returns the database type that suits a job.
    // A job is shop, feed, map, live, hosted or rented.
    public String modelFor(String job) {
        if (job.equals("map")) {
            return "spatial";
        }
        if (job.equals("live")) {
            return "in-memory";
        }
        if (job.equals("hosted") || job.equals("rented")) {
            return "cloud";
        }
        return "NoSQL";
    }
}
