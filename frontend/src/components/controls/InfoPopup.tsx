// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

const MARGIN = 8;

/** An "i" that says what a menu item is and what it does, for items that are not data layers (those have LayerRow's own).
 *  Opens on click or tap; closes on a click outside, Escape or scrolling the menu. */
export function InfoPopup({ label, children }: { label: string; children: ReactNode }) {
  const { t } = useTranslation("common");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open || !button.current || !box.current) { setAt(null); return; }
    const b = button.current.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = box.current;
    const clamp = (v: number, max: number) => Math.max(MARGIN, Math.min(v, max - MARGIN));
    // Beside the menu where there is room, otherwise (a phone) above the button.
    const panelRight = button.current.closest("[data-panel]")?.getBoundingClientRect().right ?? b.right;
    const beside = panelRight + MARGIN + w <= window.innerWidth;
    setAt({
      left: beside ? panelRight + MARGIN : clamp((window.innerWidth - w) / 2, window.innerWidth - w),
      top: clamp(beside ? b.top + b.height / 2 - h / 2 : b.top - h - MARGIN, window.innerHeight - h),
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      const n = e.target as Node;
      if (!button.current?.contains(n) && !box.current?.contains(n)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("scroll", outside, true);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("scroll", outside, true);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button} type="button" onClick={() => setOpen(!open)}
        aria-label={t("tooltips.infoAbout", { label })} aria-expanded={open}
        className="shrink-0 w-11 h-11 -my-3 sm:w-6 sm:h-6 sm:my-0 flex items-center justify-center text-white/70 hover:text-white/90 transition-colors"
      >
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
        </svg>
      </button>
      {open && createPortal(
        <div
          ref={box} role="dialog" aria-label={label}
          className="fixed z-tooltip w-80 max-w-[calc(100vw-16px)] max-h-[calc(100dvh-16px)] overflow-y-auto bg-[rgba(10,14,20,0.97)] border border-white/[0.08] rounded p-3 space-y-2 text-sm leading-relaxed text-white/85 pointer-events-auto"
          style={at ?? { left: 0, top: 0, visibility: "hidden" }}
        >
          <p className="font-medium text-white">{label}</p>
          {children}
        </div>,
        document.body,
      )}
    </>
  );
}
