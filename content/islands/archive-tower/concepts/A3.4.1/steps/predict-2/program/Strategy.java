public class Strategy {
    // advice picks a database type from the request and the number of places.
    public String advice(String request, int places) {
        String model = "relational";
        if (request.equals("route") || request.equals("region")) {
            model = "spatial";
        } else if (places > 3) {
            model = "cloud";
        }
        return model;
    }
}
