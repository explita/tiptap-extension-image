/* ── SVG icon constants ── */

const ICONS = {
  none: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>',
  left: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="21" x2="3" y1="6" y2="6"/><line x1="15" x2="3" y1="12" y2="12"/><line x1="17" x2="3" y1="18" y2="18"/></svg>',
  center:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" x2="6" y1="6" y2="6"/><line x1="21" x2="3" y1="12" y2="12"/><line x1="18" x2="6" y1="18" y2="18"/></svg>',
  right:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="21" x2="3" y1="6" y2="6"/><line x1="21" x2="9" y1="12" y2="12"/><line x1="21" x2="3" y1="18" y2="18"/></svg>',
  trash:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
} as const;

/* ── Button factory ── */

const createBtn = (
  inner: string,
  title: string,
  extraStyle = "",
): HTMLButtonElement => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.title = title;
  btn.innerHTML = inner;
  btn.dataset.active = "false";
  btn.style.cssText =
    "display:flex;align-items:center;justify-content:center;" +
    "width:22px;height:22px;border:0;border-radius:4px;" +
    "background:transparent;color:var(--image-toolbar-btn, rgba(255,255,255,0.65));" +
    "cursor:pointer;transition:background 0.1s,color 0.1s;" +
    extraStyle;
  btn.addEventListener("mouseenter", () => {
    if (btn.dataset.active === "true") return;
    btn.style.background =
      "var(--image-toolbar-btn-hover-bg, rgba(255,255,255,0.15))";
  });
  btn.addEventListener("mouseleave", () => {
    if (btn.dataset.active === "true") return;
    btn.style.background = "transparent";
  });
  btn.addEventListener("mousedown", (e) => {
    e.preventDefault();
  });
  return btn;
};

export function setToolbarButtonActive(btn: HTMLButtonElement, active: boolean) {
  btn.dataset.active = active ? "true" : "false";
  btn.setAttribute("aria-pressed", active ? "true" : "false");
  btn.style.background = active
    ? "var(--image-toolbar-btn-active-bg, #2563eb)"
    : "transparent";
  btn.style.color = active
    ? "var(--image-toolbar-btn-active, #ffffff)"
    : "var(--image-toolbar-btn, rgba(255,255,255,0.65))";
}

/* ── Factory for fresh buttons per toolbar ── */

export function createToolbarButtons() {
  return {
    noneBtn: createBtn(ICONS.none, "Inline"),
    leftBtn: createBtn(ICONS.left, "Align left"),
    centerBtn: createBtn(ICONS.center, "Align center"),
    rightBtn: createBtn(ICONS.right, "Align right"),
    altBtn: createBtn(
      "ALT",
      "Edit alt text",
      "width:auto;padding:0 5px;font-size:9px;font-weight:700;letter-spacing:0.03em;",
    ),
    deleteBtn: createBtn(ICONS.trash, "Delete image"),
  };
}
