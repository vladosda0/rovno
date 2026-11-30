// Markdown version of a public page for AI agents (site-redesign 2.7, spec R-12):
// the landing's ready markup (the same React render crawlers get) turned into
// plain Markdown, written to dist/index.md and linked from llms.txt.
// Pure: the caller hands in a parsed root element (jsdom in the build, the
// test DOM in vitest).

const BLOCK = new Set(["P", "DIV", "SECTION", "ARTICLE", "HEADER", "FOOTER", "MAIN", "NAV", "UL", "OL", "LI", "H1", "H2", "H3", "H4", "FIGURE", "ASIDE", "DETAILS", "SUMMARY", "BLOCKQUOTE"]);
const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "IMG", "PICTURE", "VIDEO", "BUTTON", "TEMPLATE", "IFRAME"]);

function absolute(href, origin) {
  if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return href;
  try {
    return new URL(href, origin).href;
  } catch {
    return href;
  }
}

// Copies the page keeps for another screen width: the Markdown takes the
// desktop one (.compact-copy and .summary-mobile repeat what is next to them).
const DUPLICATE_COPY = ["button-roll", "compact-copy", "summary-mobile"];

function hidden(el) {
  return (
    el.getAttribute("aria-hidden") === "true" ||
    el.hidden ||
    DUPLICATE_COPY.some((name) => el.classList?.contains(name))
  );
}

function squash(text) {
  return text.replace(/\s+/g, " ").trim();
}

/** Inline content of an element: text, links as [text](url), bold. */
function inline(node, origin) {
  let out = "";
  for (const child of node.childNodes) {
    if (child.nodeType === 3) {
      out += child.textContent;
    } else if (child.nodeType === 1) {
      const el = child;
      if (SKIP.has(el.tagName) || hidden(el)) continue;
      if (el.tagName === "BR") out += " ";
      else if (el.tagName === "A") {
        const text = squash(inline(el, origin));
        const href = absolute(el.getAttribute("href"), origin);
        out += text && href ? `[${text}](${href})` : text;
      } else if (el.tagName === "STRONG" || el.tagName === "B") {
        const text = squash(inline(el, origin));
        out += text ? `**${text}**` : "";
      } else {
        out += ` ${inline(el, origin)} `;
      }
    }
  }
  return out;
}

/** A button-looking link stands on its own line, like a block. */
function isBlock(el) {
  return BLOCK.has(el.tagName) || (el.tagName === "A" && el.classList.contains("button"));
}

function hasBlockChild(el) {
  return Array.from(el.children).some((c) => isBlock(c) && !hidden(c));
}

/** Text without markup marks, for headings. */
function plain(node) {
  let out = "";
  for (const child of node.childNodes) {
    if (child.nodeType === 3) out += child.textContent;
    else if (child.nodeType === 1 && !SKIP.has(child.tagName) && !hidden(child)) out += ` ${plain(child)} `;
  }
  return out;
}

function walk(el, origin, lines) {
  if (SKIP.has(el.tagName) || hidden(el)) return;
  const tag = el.tagName;
  const heading = /^H([1-4])$/.exec(tag);
  if (heading) {
    const text = squash(plain(el)).replace(/\s+([,.!?:;])/g, "$1");
    if (text) lines.push("", `${"#".repeat(Number(heading[1]))} ${text}`, "");
    return;
  }
  if (tag === "UL" || tag === "OL") {
    let n = 0;
    for (const li of el.children) {
      if (li.tagName !== "LI" || hidden(li)) continue;
      n += 1;
      const text = squash(inline(li, origin));
      if (text) lines.push(`${tag === "OL" ? `${n}.` : "-"} ${text}`);
    }
    lines.push("");
    return;
  }
  if (tag === "A") {
    const text = squash(inline(el, origin));
    const href = absolute(el.getAttribute("href"), origin);
    if (text && href) lines.push(`[${text}](${href})`, "");
    return;
  }
  if (!hasBlockChild(el)) {
    const text = squash(inline(el, origin));
    if (text) lines.push(text, "");
    return;
  }
  for (const child of el.children) walk(child, origin, lines);
}

/**
 * Markdown of a page's main content. `root` is the element holding the page
 * (its <main> is used when there is one); `origin` turns relative links into
 * absolute ones; `title` heads the document when the page has no h1.
 */
export function pageMarkdown(root, { origin, source, title } = {}) {
  const main = root.querySelector("main") ?? root;
  const lines = [];
  if (title && !main.querySelector("h1")) lines.push(`# ${title}`, "");
  if (source) lines.push(`> Markdown-версия страницы ${source} для ИИ-агентов.`, "");
  walk(main, origin, lines);
  return (
    lines
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim() + "\n"
  );
}
