// The farm calls this file. You do not change it.
public class Strategy {
    // Ask for the Registry twice. Amounts at even positions go to the first name, odd positions to the second.
    // Return what the first name counts: the sum of ALL the amounts when both names hold one Registry.
    // registry({5, 7, 2}) is 14.
    public int registry(int[] amounts) {
        Registry first = Registry.getInstance();
        Registry second = Registry.getInstance();
        for (int i = 0; i < amounts.length; i++) {
            if (i % 2 == 0) {
                first.add(amounts[i]);
            } else {
                second.add(amounts[i]);
            }
        }
        return first.count();
    }

    // Ask one GadgetFactory for a gadget of each kind and add up the prices.
    // Kind 1 is a Whistle (3), kind 2 a Lamp (8), any other kind a plain Gadget (1). priceList({1, 2, 0}) is 12.
    public int priceList(int[] kinds) {
        GadgetFactory factory = new GadgetFactory();
        int sum = 0;
        for (int i = 0; i < kinds.length; i++) {
            Gadget gadget = factory.make(kinds[i]);
            sum = sum + gadget.price();
        }
        return sum;
    }

    // One Bell and a Counter for each listener. Before ring number i (from 0), if i is less than listeners,
    // add counter i to the bell. Then ring the bell with rings[i]. Return each counter's total.
    // bell(2, {3, 4, 5}) is {12, 9}: counter 1 joined after the first ring.
    public int[] bell(int listeners, int[] rings) {
        Bell bell = new Bell();
        Counter[] counters = new Counter[listeners];
        for (int i = 0; i < listeners; i++) {
            counters[i] = new Counter();
        }
        for (int i = 0; i < rings.length; i++) {
            if (i < listeners) {
                bell.addListener(counters[i]);
            }
            bell.ring(rings[i]);
        }
        int[] totals = new int[listeners];
        for (int i = 0; i < listeners; i++) {
            totals[i] = counters[i].total();
        }
        return totals;
    }
}
