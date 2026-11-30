// The new site's button label for the public knowledge-base pages (site-redesign
// 2.11): the same rolling label as SiteButtonLink (src/components/site/SiteButton.tsx),
// for the places that need a real <button> or a router <Link> instead of a plain <a>.
// The readable copy stays for screen readers and crawlers; the roll is decoration.
import { forwardRef, type ButtonHTMLAttributes } from "react";
import type { SiteButtonVariant } from "@/components/site/SiteButton";

export function KbSiteLabel({ text }: { text: string }) {
  return (
    <span className="button-label">
      <span className="button-readable">{text}</span>
      <span className="button-roll" aria-hidden="true">
        <span>{text}</span>
        <span className="button-roll-copy">{text}</span>
      </span>
    </span>
  );
}

/** Class list of a site button (responsive size). */
function kbSiteButtonClass(variant: SiteButtonVariant = "secondary"): string {
  return `button button--${variant} button--responsive`;
}

type KbSiteButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  variant?: SiteButtonVariant;
  label: string;
};

/**
 * A real <button> in the site look («Повторить», «Следить за изменениями» for a signed-in reader).
 * Forwards its ref so it can sit inside a Radix trigger (asChild).
 */
export const KbSiteButton = forwardRef<HTMLButtonElement, KbSiteButtonProps>(function KbSiteButton(
  { variant = "secondary", label, className = "", type = "button", ...props },
  ref,
) {
  return (
    <button {...props} ref={ref} type={type} className={`${kbSiteButtonClass(variant)} ${className}`.trim()}>
      <KbSiteLabel text={label} />
    </button>
  );
});
