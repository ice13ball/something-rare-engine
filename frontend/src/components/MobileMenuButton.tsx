// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toolsUrl } from "../utils/toolsLink";
import { usePhoneBar } from "./phoneSheet";

/**
 * Mobile-only "more" menu, opened by "More" in the bottom bar (PhoneBar).
 * Replaces the bottom FooterLinks bar (which doesn't fit on narrow viewports
 * and overlaps the bottom bar). A bottom-sheet with the data reference and the
 * same links the desktop bar shows. Hidden on ≥ 640 px so desktop UX
 * is untouched.
 */
export function MobileMenuButton({
  onReopenConsent,
  onOpenFeedback,
}: {
  onReopenConsent?: () => void;
  onOpenFeedback?: () => void;
}) {
  const open = usePhoneBar(s => s.sheet === "more");
  const { t, i18n } = useTranslation("common");
  const close = () => usePhoneBar.getState().closed("more");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="sm:hidden">
      {open && (
        <div className="fixed inset-0 z-overlay">
          <div className="absolute inset-0 bg-black/40" onClick={close} />
          <div className="absolute bottom-0 left-0 right-0 max-h-[75vh] bg-[rgba(10,14,20,0.97)] border-t border-white/[0.08] rounded-t-lg flex flex-col overflow-hidden animate-slide-up">
            <div className="flex justify-center pt-2 pb-1 shrink-0">
              <div className="w-8 h-1 rounded-full bg-white/20" />
            </div>
            <div className="flex items-center justify-between px-4 py-2 shrink-0 border-b border-white/[0.06]">
              <p className="text-white/80 text-sm font-mono uppercase tracking-wider">{t("site.menu.heading")}</p>
              <button
                onClick={close}
                aria-label={t("site.menu.close")}
                className="text-white/65 hover:text-white/90 text-xl leading-none w-8 h-8 flex items-center justify-center transition-colors"
              >
                ×
              </button>
            </div>
            <nav className="overflow-y-auto divide-y divide-white/[0.06]">
              <button
                onClick={() => { close(); usePhoneBar.getState().setLegendOpen(true); }}
                className="block w-full text-left px-4 py-3 text-white/85 hover:text-white text-sm"
              >
                {t("tooltips.dataReference")}
              </button>
              <Link to="/blog"          onClick={close} className="block px-4 py-3 text-white/85 hover:text-white text-sm">{t("site.footer.blog")}</Link>
              <Link to="/about"         onClick={close} className="block px-4 py-3 text-white/85 hover:text-white text-sm">{t("site.footer.about")}</Link>
              <a href={toolsUrl(i18n.resolvedLanguage)} onClick={close} className="block px-4 py-3 text-white/85 hover:text-white text-sm">
                {t("site.footer.tools")}
                <span className="block text-white/55 text-sm mt-0.5">{t("site.footer.toolsHint")}</span>
              </a>
              {onOpenFeedback && (
                <button
                  onClick={() => { onOpenFeedback(); close(); }}
                  className="block w-full text-left px-4 py-3 text-white/85 hover:text-white text-sm"
                >
                  {t("site.footer.feedback")}
                </button>
              )}
              <Link to="/privacy"       onClick={close} className="block px-4 py-3 text-white/85 hover:text-white text-sm">{t("site.footer.privacy")}</Link>
              <Link to="/terms"         onClick={close} className="block px-4 py-3 text-white/85 hover:text-white text-sm">{t("site.footer.terms")}</Link>
              <Link to="/about#citation" onClick={close} className="block px-4 py-3 text-white/85 hover:text-white text-sm">{t("site.footer.cite")}</Link>
              {onReopenConsent && (
                <button
                  onClick={() => { onReopenConsent(); close(); }}
                  className="block w-full text-left px-4 py-3 text-white/85 hover:text-white text-sm"
                >
                  {t("site.footer.cookieSettings")}
                </button>
              )}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
