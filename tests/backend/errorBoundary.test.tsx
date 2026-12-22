// The route error boundary (app/error.tsx, bug S6 second half, M1 step 8): structure and copy only.
import { fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorBoundary from "@/app/error";
import GlobalError from "@/app/global-error";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));

describe("app/error.tsx", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the heading and a Try again button that calls reset, and prints nothing to the console", () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((method) => vi.spyOn(console, method).mockImplementation(() => undefined));
    const reset = vi.fn();
    render(<ErrorBoundary error={new Error("a render threw")} reset={reset} />);
    expect(screen.getByRole("heading", { level: 1, name: "Something went wrong." })).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Try again" });
    expect(button).toHaveAttribute("type", "button");
    expect(reset).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(reset).toHaveBeenCalledTimes(1);
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
    }
  });
});

describe("app/global-error.tsx", () => {
  it("shows the same board for a failure in the root layout, where the 3D world lives: Try again and the way back to the map", () => {
    const page = renderToStaticMarkup(<GlobalError error={new Error("the island did not load")} reset={() => undefined} />);
    expect(page).toMatch(/^<html lang="en".*<body>/);
    for (const part of ["Something went wrong.", "Try again", 'href="/map"', "Back to the map"]) expect(page).toContain(part);
  });
});
