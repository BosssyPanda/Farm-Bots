// The recap after 3 wrong runs: when it shows (the 3rd run in a row that was not right in the same challenge, until it
// is passed) and what is on it (only what the topic's card already says).
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RecapPaper } from "@/components/screens/kitIsland/RecapPaper";
import { KIT_COPY } from "@/components/screens/kit/copy";
import { recapShows } from "@/lib/ui/kit/recap";
import type { ExplainCard } from "@/lib/ui/explainCards";

const card = { topic: "B2.3.1", title: "Lines run in order", code: ["drone.moveEast();", "drone.plant(Crop.WHEAT);"], parts: [{ part: "moveEast", say: "Moves Bossy 1 tile east.", marks: [], bracket: null }, { part: "plant", say: "Plants on this tile.", marks: [], bracket: null }] } as unknown as ExplainCard;

describe("recapShows", () => {
  const record = (notRightRuns: number, status: "passed" | "tried" = "tried") => ({ status, notRightRuns });
  it("comes with the 3rd run that was not right, not before", () => {
    expect(recapShows(record(2))).toBe(false);
    expect(recapShows(record(3))).toBe(true);
    expect(recapShows(record(7))).toBe(true);
  });
  it("is gone once the challenge is passed, and never without a record", () => {
    expect(recapShows(record(3, "passed"))).toBe(false);
    expect(recapShows(undefined)).toBe(false);
  });
});

describe("RecapPaper", () => {
  it("shows the card's own code and lines under 'A quick look back', and Full lesson opens the lesson", () => {
    const full = vi.fn();
    render(<RecapPaper card={card} onFullLesson={full} />);
    expect(screen.getByText(KIT_COPY.recapTitle)).toBeInTheDocument();
    expect(screen.getByText("drone.plant(Crop.WHEAT);")).toBeInTheDocument();
    expect(screen.getByText("Plants on this tile.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: KIT_COPY.fullLesson }));
    expect(full).toHaveBeenCalledTimes(1);
  });
});
