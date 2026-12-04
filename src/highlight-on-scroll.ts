/**
 * Lights up <mark class="hl"> phrases as they scroll into view.
 * Works for static markup and for marks rendered later by React islands.
 */
const SELECTOR = "mark.hl";
const STAGGER_MS = 140;

export function initHighlightOnScroll() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) {
    const lightAll = () => document.querySelectorAll(SELECTOR).forEach((m) => m.classList.add("is-lit"));
    lightAll();
    new MutationObserver(lightAll).observe(document.body, { childList: true, subtree: true });
    return;
  }

  const seen = new WeakSet<Element>();
  const io = new IntersectionObserver(
    (entries) => {
      const entering = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
      entering.forEach((e, i) => {
        io.unobserve(e.target);
        window.setTimeout(() => e.target.classList.add("is-lit"), i * STAGGER_MS);
      });
    },
    // Trigger once the phrase is a little way up from the bottom edge.
    { rootMargin: "0px 0px -18% 0px", threshold: 1 },
  );

  const observe = (root: ParentNode) => {
    root.querySelectorAll(SELECTOR).forEach((m) => {
      if (seen.has(m)) return;
      seen.add(m);
      io.observe(m);
    });
  };

  observe(document);
  // Marks inside React islands mount after this runs.
  new MutationObserver((records) => {
    for (const r of records) {
      r.addedNodes.forEach((n) => {
        if (n instanceof Element) {
          if (n.matches(SELECTOR)) observe(n.parentElement ?? document);
          else observe(n);
        }
      });
    }
  }).observe(document.body, { childList: true, subtree: true });
}
