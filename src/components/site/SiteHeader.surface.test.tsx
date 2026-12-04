// The header turns cream over a blue panel even when that panel mounts after the header
// (knowledge-base hubs render their final call to action once the data has loaded).
import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SiteHeader } from "./SiteHeader";

function rect(top: number, bottom: number): DOMRect {
  return { top, bottom, left: 0, right: 1280, width: 1280, height: bottom - top, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
}

describe("site header surface over blue panels", () => {
  afterEach(() => {
    document.querySelectorAll(".final-cta").forEach((element) => element.remove());
    vi.restoreAllMocks();
  });

  it("turns light over a final call to action mounted after the header", () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains("site-header")) return rect(16, 72);
      if (this.classList.contains("final-cta")) return rect(0, 600);
      return rect(0, 0);
    });
    const { container } = render(<SiteHeader />);
    const header = container.querySelector(".site-header")!;
    expect(header.getAttribute("data-surface")).toBe("blue");

    const panel = document.createElement("section");
    panel.className = "final-cta";
    document.body.appendChild(panel);
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    expect(header.getAttribute("data-surface")).toBe("light");
  });
});
