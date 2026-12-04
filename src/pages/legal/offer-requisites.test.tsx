// The offer carries the seller's requisites at its end (Vlad 2026-12-04), as the old layout's footer did.
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Offer from "./Offer";
import Refund from "./Refund";

vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));

describe("offer requisites", () => {
  it("shows the full requisites under the offer", () => {
    const { container } = render(
      <MemoryRouter>
        <Offer />
      </MemoryRouter>,
    );
    const block = container.querySelector(".legal-document footer.legal-requisites")!;
    const text = (block.textContent ?? "").replace(/\s+/g, " ");
    expect(text).toContain("ИП Горлов Владислав Алексеевич");
    expect(text).toContain("ИНН 575309671587 · ОГРНИП 326470400066950");
    expect(text).toContain("188824, Россия, Ленинградская обл., Выборгский р-н, п. Поляны, ул. Харалужная, д. 1");
    expect(block.querySelector('a[href="mailto:vlad@rovno.ai"]')).not.toBeNull();
    expect(block.querySelector('a[href="tel:+79215599969"]')?.textContent).toBe("+7 (921) 559-99-69");
  });

  it("leaves the other documents without the block", () => {
    const { container } = render(
      <MemoryRouter>
        <Refund />
      </MemoryRouter>,
    );
    expect(container.querySelector("footer.legal-requisites")).toBeNull();
  });
});
