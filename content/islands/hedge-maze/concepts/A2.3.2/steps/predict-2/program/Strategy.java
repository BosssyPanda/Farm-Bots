public class Strategy {
    public int linkCost(int distance, int range, int unitCost, int repeaterCost) {
        int repeaters = (distance - 1) / range;
        return distance * unitCost + repeaters * repeaterCost;
    }
}
