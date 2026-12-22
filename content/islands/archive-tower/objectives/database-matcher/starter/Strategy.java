public class Strategy {
    // Return the database type that suits the job, spelled "NoSQL", "cloud", "spatial" or "in-memory".
    // The job is shop, feed, map, live, hosted or rented. The example job map gives "spatial".
    public String modelFor(String job) {
        return "";
    }

    // Return how many of the jobs suit the type model.
    // The jobs {"map", "shop", "feed"} with the model "NoSQL" give 2.
    public int countModel(String[] jobs, String model) {
        return 0;
    }
}
