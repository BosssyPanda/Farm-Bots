import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CodeClipboard, type CodeClipboardProps } from "@/components/screens/kit/CodeClipboard";
import { tokenizeLine } from "@/components/screens/kit/highlight";

describe("highlighter", () => {
  it("marks keywords, types, methods, numbers and comments", () => {
    const kinds = (line: string): string[] => tokenizeLine(line).filter((t) => t.kind !== null).map((t) => `${t.kind}:${t.text}`);
    expect(kinds("for (int row = 0; row < 3; row++) {")).toEqual(["k:for", "k:int", "n:0", "n:3"]);
    expect(kinds("drone.plant(Crop.WHEAT);")).toEqual(["m:plant", "t:Crop", "t:WHEAT"]);
    expect(kinds("// Later, when it is ripe:")).toEqual(["c:// Later, when it is ripe:"]);
    expect(kinds("while (drone.harvest()) {")).toEqual(["k:while", "m:harvest"]);
  });

  it("keeps every character", () => {
    const line = '    String s = "a // b"; // c';
    expect(tokenizeLine(line).map((t) => t.text).join("")).toBe(line);
  });
});

const props: CodeClipboardProps = {
  fileName: "Strategy.java",
  tag: "Scripted demo",
  code: "int a = 1;\n// done",
  status: { text: "Ready", kind: "idle" },
  folded: false,
  onFoldChange: () => undefined,
};

describe("code clipboard", () => {
  it("open: header, numbered lines, tag and status", () => {
    render(<CodeClipboard {...props} />);
    expect(screen.getByRole("complementary", { name: "Strategy.java" })).toBeInTheDocument();
    expect(screen.getByText("Scripted demo")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Java source, 2 lines" }).querySelectorAll("li")).toHaveLength(2);
    expect(screen.getByRole("status")).toHaveTextContent("Ready");
    expect(screen.getByRole("status")).toHaveAttribute("data-kind", "idle");
  });

  it("shows no tag when null", () => {
    render(<CodeClipboard {...props} tag={null} />);
    expect(screen.queryByText("Scripted demo")).toBeNull();
  });

  it("folds from the card and unfolds from the tab", () => {
    const onFoldChange = vi.fn();
    const { rerender } = render(<CodeClipboard {...props} onFoldChange={onFoldChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Fold code card" }));
    expect(onFoldChange).toHaveBeenLastCalledWith(true);
    rerender(<CodeClipboard {...props} folded onFoldChange={onFoldChange} />);
    expect(document.querySelector("aside")).toHaveAttribute("inert");
    expect(screen.getByRole("button", { name: "Code" })).not.toHaveAttribute("inert");
    fireEvent.click(screen.getByRole("button", { name: "Code" }));
    expect(onFoldChange).toHaveBeenLastCalledWith(false);
  });

  it("passes the status kind through", () => {
    render(<CodeClipboard {...props} status={{ text: "Passed", kind: "pass" }} />);
    expect(screen.getByRole("status")).toHaveAttribute("data-kind", "pass");
  });
});
