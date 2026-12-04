// site-redesign 2.12: a signed-in visitor's «Мои проекты» is never cut to «Мои г».
import { readFileSync } from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SiteHeader } from "./SiteHeader";

const css = readFileSync(path.resolve(process.cwd(), "src/components/site/site.css"), "utf8");

describe("site header account button (2.12)", () => {
  it("marks the signed-in button so it takes its own width", () => {
    const { container } = render(<SiteHeader cta={{ startPath: "/home", loginPath: "/home", signedIn: true }} />);
    const actions = container.querySelector(".header-actions")!;
    expect(actions.classList.contains("header-actions--account")).toBe(true);
    const account = actions.querySelector("a.button.header-account")!;
    expect(account.querySelector(".button-readable")!.textContent).toBe("Мои проекты");
  });

  it("leaves «Войти» in its designer slot for an anonymous visitor", () => {
    const { container } = render(<SiteHeader cta={{ startPath: "/auth/signup", loginPath: "/auth/login", signedIn: false }} />);
    expect(container.querySelector(".header-account")).toBeNull();
    expect(container.querySelector(".header-actions--account")).toBeNull();
  });

  it("frees the width and drops «Демо» only on a 744-849 px tablet (CSS)", () => {
    expect(css).toContain(".rv-site .header-actions .button.header-account:first-child{width:auto}");
    expect(css).toContain("@media (min-width:744px) and (max-width:849px){.rv-site .header-actions--account .button:last-child{display:none}}");
  });
});
