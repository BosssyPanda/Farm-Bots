/** What every island's landmark component takes (island scenes and World Map proxies alike). */
export interface LandmarkProps {
  /** Ambient parts (windmill blades) turn; false under reduced motion and on the World Map. */
  readonly turning: boolean;
}
