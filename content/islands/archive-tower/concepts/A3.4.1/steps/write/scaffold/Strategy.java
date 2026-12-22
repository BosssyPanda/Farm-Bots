public class Strategy {
    // modelFor returns the database type that suits a job.
    // map is spatial and live is in-memory. Every other job stays NoSQL unless you change it.
    public String modelFor(String job) {
        String model = "NoSQL";
        if (job.equals("map")) {
            model = "spatial";
        }
        if (job.equals("live")) {
            model = "in-memory";
        }
        //<edit>
        // When job is hosted or rented, set model to "cloud".
        //</edit>
        return model;
    }
}
