package farmbots.islands.hedgemaze;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import java.util.List;

/**
 * cloud-stack (Hedge Maze, IB A1.1.9 cloud services): a cloud stack has 4 layers (0 hardware, 1 operating system,
 * 2 runtime, 3 application) and 3 service types (1 IaaS, 2 PaaS, 3 SaaS). The player writes
 * {@code int customerLayers(int service)}, {@code int providerLayers(int service)} and
 * {@code int chooseService(int lowestNeeded)}. The harness calls each method itself (wrapper none): case i calls
 * METHODS.get(i % 3) and each check judges only its own method's cases. Rounds (case index / 3) 0 to 3 give every
 * service, or every lowest needed layer, once; later rounds are random.
 */
public final class CloudStackChecks implements ObjectiveChecks {
    private static final String CUSTOMER = "customerLayers";
    private static final String PROVIDER = "providerLayers";
    private static final String CHOOSE = "chooseService";
    private static final List<String> METHODS = List.of(CUSTOMER, PROVIDER, CHOOSE);
    private static final int LAYERS = 4;
    private static final int SERVICES = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(CHOOSE)) {
            int lowest = round < LAYERS ? 1 + round : rng.nextInt(1, LAYERS + 1);
            return new Case("the lowest layer needed " + lowest, Plot.of(1, 1), Call.method(CHOOSE, Call.of(lowest)));
        }
        int service = round < SERVICES ? 1 + round : rng.nextInt(1, SERVICES + 1);
        return new Case("service " + service, Plot.of(1, 1), Call.method(method, Call.of(service)));
    }

    private static int customer(int service) {
        return service == 1 ? 3 : service == 2 ? 1 : 0;
    }

    private static int choose(int lowest) {
        int needed = LAYERS - lowest;
        int best = 1;
        for (int service = 2; service <= SERVICES; service++) {
            if (customer(service) >= needed) {
                best = service;
            }
        }
        return best;
    }

    private static int want(String method, int arg) {
        if (method.equals(CUSTOMER)) {
            return customer(arg);
        }
        return method.equals(PROVIDER) ? LAYERS - customer(arg) : choose(arg);
    }

    @Override
    public Object expected(Case kase) {
        return want(kase.call().name(), kase.call().args().get(0).intValue());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("customer-right", "Wrong customer layers", (state, result) -> judge(state, result, CUSTOMER)),
                new Check("provider-right", "Wrong provider layers", (state, result) -> judge(state, result, PROVIDER)),
                new Check("choice-right", "Wrong service choice", (state, result) -> judge(state, result, CHOOSE)));
    }

    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int arg = state.call().args().get(0).intValue();
        int want = want(method, arg);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String detail = "your " + method + " method returned " + got + " for " + arg + "; the right answer is " + want;
        if (method.equals(CUSTOMER)) {
            detail += ": IaaS (1) leaves 3 layers to the customer, PaaS (2) leaves 1 and SaaS (3) leaves 0";
        } else if (method.equals(PROVIDER)) {
            detail += ": the provider manages the layers of the 4 that the customer does not";
        } else {
            detail += ": pick the service that leaves the provider the most work while the customer still manages "
                    + (LAYERS - arg) + " layers or more";
        }
        result.fail(detail);
    }
}
