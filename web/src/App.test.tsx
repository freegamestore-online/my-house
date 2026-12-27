import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { newHouse, save } from "./game/sim";

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

describe("My House", () => {
  it("shows the house and every way into it", () => {
    render(<App />);
    expect(screen.getByRole("img", { name: /Your house/ })).toBeInTheDocument();
    for (const n of [/^To do/, /^Bills/, "Work", "Decorate", "Build", "Tools"]) expect(screen.getByRole("button", { name: n })).toBeInTheDocument();
  });
  it("pays a bill", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /^Bills/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Pay \$/ }));
    expect(screen.getByText(/All paid/)).toBeInTheDocument();
  });
  it("goes from the list to the repair, and gives the parts back if you stop", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /^To do/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "Go" })[0]!);
    fireEvent.click(screen.getByRole("button", { name: /^Fix it/ }));
    expect(screen.getByRole("heading", { name: "Dripping tap" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(JSON.parse(localStorage.getItem("my-house:v1")!).money).toBe(150);
  });
  it("opens every sheet, and every room", () => {
    const h = newHouse();
    h.money = 9000; h.rooms.attic.reno = true; h.works.kitchen = 1; h.cut = ["power"];
    save(h);
    render(<App />);
    for (const n of [/^To do/, /^Bills/, "Work", "Decorate", "Build, 1", "Tools", "About your house"]) {
      fireEvent.click(screen.getByRole("button", { name: n }));
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      fireEvent.keyDown(window, { key: "Escape" });
      expect(screen.queryByRole("dialog")).toBeNull();
    }
    fireEvent.click(screen.getByRole("button", { name: /^To do/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "Go" })[0]!);
    const seen = new Set<string>();
    for (let i = 0; i < 6; i++) { seen.add(screen.getByRole("img", { name: /kitchen|living|bed|bath|attic|garden/i }).getAttribute("aria-label")!); fireEvent.click(screen.getByRole("button", { name: "Next room" })); }
    expect(seen.size).toBe(6);
  });
  it("finishes a renovation that was done just before the game closed", () => {
    const h = newHouse();
    h.works.kitchen = 3;
    save(h);
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Build" }));
    expect(screen.getByText("Done")).toBeInTheDocument();
  });
});
