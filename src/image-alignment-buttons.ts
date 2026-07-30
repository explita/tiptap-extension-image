/* ── SVG icon constants ── */

const ICONS = {
  none: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>',
  left: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="21" x2="3" y1="6" y2="6"/><line x1="15" x2="3" y1="12" y2="12"/><line x1="17" x2="3" y1="18" y2="18"/></svg>',
  center:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" x2="6" y1="6" y2="6"/><line x1="21" x2="3" y1="12" y2="12"/><line x1="18" x2="6" y1="18" y2="18"/></svg>',
  right:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="21" x2="3" y1="6" y2="6"/><line x1="21" x2="9" y1="12" y2="12"/><line x1="21" x2="3" y1="18" y2="18"/></svg>',
} as const;

/* ── Button factory ── */

const createBtn = (inner: string, title: string): HTMLButtonElement => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.title = title;
  btn.innerHTML = inner;
  btn.style.cssText =
    "display:flex;align-items:center;justify-content:center;" +
    "width:22px;height:22px;border:0;border-radius:4px;" +
    "background:transparent;color:var(--image-toolbar-btn, rgba(255,255,255,0.6));" +
    "cursor:pointer;transition:background 0.1s;";
  btn.addEventListener("mouseenter", () => {
    btn.style.background =
      "var(--image-toolbar-btn-hover-bg, rgba(255,255,255,0.15))";
  });
  btn.addEventListener("mouseleave", () => {
    btn.style.background = "transparent";
  });
  btn.addEventListener("mousedown", (e) => {
    e.preventDefault();
    // Don't stop propagation — PM needs mousedown to select the image node
  });
  return btn;
};

/* ── Factory for fresh buttons per toolbar ── */

export function createToolbarButtons() {
  return {
    noneBtn: createBtn(ICONS.none, "Inline"),
    leftBtn: createBtn(ICONS.left, "Align left"),
    centerBtn: createBtn(ICONS.center, "Align center"),
    rightBtn: createBtn(ICONS.right, "Align right"),
  };
}
