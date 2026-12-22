"use client";
/**
 * FOR THE OWNER'S CHOICE ONLY: 3 small planks at the top middle that pick the flight to try (1 through the clouds,
 * 2 behind Bossy, 3 down the waterfall). When the owner has chosen, delete this file and its 1 line in WorldMapScreen.
 */
import type { ReactElement } from "react";
import { useMapView, type MapFlight } from "@/lib/stores/mapView";
import styles from "./signs.module.css";

const FLIGHTS: readonly MapFlight[] = [1, 2, 3];

export function FlightPicker(): ReactElement {
  const flight = useMapView((state) => state.flight);
  const pickFlight = useMapView((state) => state.pickFlight);
  return (
    <div role="group" aria-label="Flight" className={styles.flights}>
      {FLIGHTS.map((id) => (
        <button key={id} type="button" aria-pressed={flight === id} className={styles.flight} onClick={() => pickFlight(id)}>
          {`Flight ${id}`}
        </button>
      ))}
    </div>
  );
}
