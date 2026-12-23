// The chain and the test-out button on screen: the closed page waits for the save and says what is missing; the
// lesson's first card offers "I know this already"; the map sign's accessible name carries the missing words.
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ExplainSheet } from "@/components/screens/explain/ExplainSheet";
import { islandLinkName } from "@/components/screens/map/copy";
import { KIT_COPY } from "@/components/screens/kit/copy";
import type { ExplainCard } from "@/lib/ui/explainCards";

const card: ExplainCard = { topic: "B2.3.1", title: "Lines run in order", code: ["drone.plant(Crop.WHEAT);"], parts: [{ part: "plant", say: "Plants on this tile.", marks: [{ line: 0, from: 0, to: 5 }], bracket: null }] } as unknown as ExplainCard;

describe("the test-out button", () => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} unobserve(): void {} disconnect(): void {} });
  it("shows on a first card with its line, and goes to the challenge when pressed", () => {
    const go = vi.fn();
    render(<ExplainSheet card={card} onKnowIt={go} />);
    fireEvent.click(screen.getByRole("button", { name: KIT_COPY.knowIt }));
    expect(go).toHaveBeenCalledTimes(1);
    expect(screen.getByText(KIT_COPY.knowItNote)).toBeInTheDocument();
  });

  it("is not there on any other card", () => {
    render(<ExplainSheet card={card} />);
    expect(screen.queryByRole("button", { name: KIT_COPY.knowIt })).toBeNull();
  });
});

describe("a map sign for an island the chain has not opened", () => {
  const facts = { name: "Market Town", done: 0, total: 5, suggested: false, hlOnly: false, locked: true, comingSoon: false };
  it("reads what is missing after the word locked", () => {
    expect(islandLinkName({ ...facts, chainSentence: "Opens after 9 of 12 lesson challenges on Home Farm. You have 4." })).toBe("Market Town, 0 of 5 concepts done, locked, Opens after 9 of 12 lesson challenges on Home Farm. You have 4.");
  });
});
