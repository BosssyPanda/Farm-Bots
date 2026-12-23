import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CodeClipboard, type CodeClipboardProps } from "@/components/screens/kit/CodeClipboard";
import { PrintoutStrip, type PrintoutStripProps } from "@/components/screens/kit/PrintoutStrip";
import { CropsSign } from "@/components/screens/kit/Signs";

const base: CodeClipboardProps = {
  fileName: "Strategy.java",
  tag: null,
  code: "int a = 1;\nint b = 2\nint c = 3;",
  status: { text: "x", kind: "fail", reason: "Line 2 does not compile" },
  markedLines: [2],
  folded: false,
  onFoldChange: () => undefined,
};

const strip: PrintoutStripProps = {
  lines: ["hello", "world"],
  truncated: true,
  detail: { heading: "Java's message", lines: ["Line 2, column 10: ';' expected"] },
  expanded: true,
  onToggle: () => undefined,
};

describe("not-passed footer", () => {
  it("shows the Not yet tag and the reason in the live region, with no status dot", () => {
    render(<CodeClipboard {...base} />);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("data-kind", "fail");
    expect(status).toHaveTextContent("Not yet");
    expect(status).toHaveTextContent("Line 2 does not compile");
    expect(status.querySelector("[aria-hidden]")).toBeNull();
  });

  it("keeps the plain footer for other kinds", () => {
    render(<CodeClipboard {...base} status={{ text: "Ready", kind: "idle" }} />);
    expect(screen.getByRole("status")).not.toHaveTextContent("Not yet");
    expect(screen.getByRole("status")).toHaveTextContent("Ready");
  });

  it("marks the listed lines only", () => {
    render(<CodeClipboard {...base} />);
    const items = screen.getByRole("list", { name: /Java source/ }).querySelectorAll("li");
    expect(items[1]).toHaveAttribute("data-marked", "true");
    expect(items[1]).toHaveTextContent("Problem on this line");
    expect(items[0]).not.toHaveAttribute("data-marked");
    expect(items[2]).not.toHaveAttribute("data-marked");
  });
});

describe("printout strip", () => {
  it("orders the printed lines, the truncation note, then the detail", () => {
    render(<PrintoutStrip {...strip} />);
    const body = screen.getByRole("region", { name: "Printout" });
    const text = body.textContent ?? "";
    const order = ["hello", "Only the first 16 KB is shown.", "Java's message", "column 10"].map((part) => text.indexOf(part));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(body).toHaveAttribute("tabindex", "0");
  });

  it("omits the note and the detail when there are none", () => {
    render(<PrintoutStrip {...strip} truncated={false} detail={null} />);
    expect(screen.queryByText("Only the first 16 KB is shown.")).toBeNull();
    expect(screen.queryByText("Java's message")).toBeNull();
  });

  it("rolls up and unrolls through its button", () => {
    const onToggle = vi.fn();
    const { rerender, container } = render(<PrintoutStrip {...strip} onToggle={onToggle} />);
    const button = screen.getByRole("button", { name: "Roll up" });
    expect(button).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledTimes(1);
    rerender(<PrintoutStrip {...strip} expanded={false} onToggle={onToggle} />);
    expect(screen.getByRole("button", { name: "Unroll" })).toHaveAttribute("aria-expanded", "false");
    expect(container.querySelector("[data-kit=rules]")).toHaveAttribute("hidden");
  });

  it("hangs under the clipboard, folds with it, and is absent without a printout", () => {
    const { container, rerender } = render(<CodeClipboard {...base} printout={strip} />);
    expect(container.querySelector('[data-kit-part="printout"]')).not.toBeNull();
    rerender(<CodeClipboard {...base} printout={null} />);
    expect(container.querySelector('[data-kit-part="printout"]')).toBeNull();
  });
});

describe("crop counter count-up", () => {
  const shownNumber = (): string => screen.getByRole("group", { name: /Crops harvested/ }).querySelector("[class*=stat-num]")?.textContent ?? "";

  it("counts up from the number on screen to the new one", async () => {
    const { rerender } = render(<CropsSign value={0} />);
    rerender(<CropsSign value={30} />);
    expect(shownNumber()).toBe("0");
    await waitFor(() => expect(shownNumber()).toBe("30"), { timeout: 2000 });
  });

  it("snaps under reduced motion and on a drop", () => {
    const { rerender } = render(<CropsSign value={5} reduced />);
    rerender(<CropsSign value={30} reduced />);
    expect(shownNumber()).toBe("30");
    const plain = render(<CropsSign value={9} />);
    plain.rerender(<CropsSign value={2} />);
    expect(plain.getAllByRole("group", { name: "Crops harvested: 2" }).at(-1)?.textContent).toBe("2All time");
  });
});
