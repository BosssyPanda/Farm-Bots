public class Strategy {
    // A control system is a loop: the sensor reads, the controller decides, the actuator acts.
    // Real devices use it: a thermostat (temperature sensor, boiler), an irrigation controller
    // (soil sensor, valve), an automatic door (motion sensor, motor), a lift (floor sensor, motor),
    // traffic lights (road sensor, lamps), a washing machine (water level sensor, pump),
    // a home alarm (door sensor, siren) and a self-driving car (camera, steering and brakes).
    // On/off control: the actuator is on or off. A threshold is the limit that flips it.
    // Here Bossy is the heater. Wheat on a tile means the heater was on that hour.
    public void run(Drone drone, Farm farm) {
        int[] readings = {15, 17, 19, 16};
        for (int i = 0; i < readings.length; i++) {
            int reading = readings[i];         // sensor
            drone.watch("reading", reading);
            if (reading < 18) {                // controller
                drone.plant(Crop.WHEAT);       // actuator: heater on
            }
            drone.moveEast();
        }
    }
}
