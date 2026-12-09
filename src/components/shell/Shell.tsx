"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { MENU_EXTRAS, SECTIONS } from "@/lib/sections";
import { DemoBanner } from "./DemoBanner";
import { Logo } from "./Logo";
import { SectionIcon } from "./SectionIcon";

function normalize(path: string): string {
  return path.length > 1 ? path.replace(/\/$/, "") : path;
}

/**
 * App chrome: demo banner, top bar and the slide-in menu.
 * The menu is a native modal <dialog>: the browser traps focus, closes on Esc
 * and returns focus to the menu button. It is hidden by default at every size.
 */
export function Shell({ children }: { children: ReactNode }) {
  const pathname = normalize(usePathname() ?? "/");
  // Remember WHERE the menu was opened; a route change closes it automatically.
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const open = openedAt === pathname;
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const close = () => setOpenedAt(null);
  const onBackdropClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget) close();
  };

  const isCurrent = (href: string) => {
    const target = normalize(href);
    return target === "/" ? pathname === "/" : pathname === target || pathname.startsWith(`${target}/`);
  };

  const linkClass = (href: string) =>
    cn(
      "flex items-center gap-3 rounded-md px-3 py-2.5 text-[0.95rem] transition-colors hover:bg-blush",
      isCurrent(href) ? "font-semibold text-wine" : "text-ink",
    );

  return (
    <>
      <a
        href="#content"
        className="no-print sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-cream focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-wine focus:shadow-card"
      >
        Skip to content
      </a>
      <header data-shell-chrome className="sticky top-0 z-30">
        <DemoBanner />
        <div className="border-b border-blush-deep bg-cream/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-2 sm:gap-3 sm:px-4 lg:px-6">
            <button
              type="button"
              onClick={() => setOpenedAt(pathname)}
              aria-label="Open menu"
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-controls="site-menu"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-wine hover:bg-blush"
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <Link href="/" aria-label="Ciera Grace Consulting, back to dashboard" className="rounded-md">
              <Logo variant="compact" />
            </Link>
            <span className="ml-auto hidden border-l border-blush-deep pl-4 text-[0.7rem] font-medium uppercase tracking-[0.24em] text-ink-soft min-[480px]:block">
              Roofing Operations
            </span>
          </div>
        </div>
      </header>

      <dialog
        ref={dialogRef}
        id="site-menu"
        aria-label="Main menu"
        onClose={close}
        onClick={onBackdropClick}
        className="sidebar-dialog no-print fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(20rem,86vw)] max-w-none bg-cream p-0 text-ink shadow-panel"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-blush-deep px-4 py-3">
            <Logo variant="compact" />
            <button
              type="button"
              onClick={close}
              aria-label="Close menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md text-wine hover:bg-blush"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <nav aria-label="Sections" className="flex-1 overflow-y-auto px-2 py-3">
            <ul className="space-y-0.5">
              {MENU_EXTRAS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} onClick={close} aria-current={isCurrent(item.href) ? "page" : undefined} className={linkClass(item.href)}>
                    <span className="w-5" aria-hidden="true" />
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-4 px-3 pb-1 text-[0.65rem] font-medium uppercase tracking-[0.24em] text-ink-soft">Sections</p>
            <ul className="space-y-0.5">
              {SECTIONS.map((s) => (
                <li key={s.href}>
                  <Link
                    href={s.href}
                    onClick={close}
                    aria-current={!s.subLinks && isCurrent(s.href) ? "page" : undefined}
                    className={s.subLinks ? "flex items-center gap-3 rounded-md px-3 py-2.5 text-[0.95rem] text-ink transition-colors hover:bg-blush" : linkClass(s.href)}
                  >
                    <SectionIcon name={s.id} className="h-5 w-5 shrink-0 text-gold-deep" />
                    {s.title}
                  </Link>
                  {s.subLinks && (
                    <ul className="mb-1 space-y-0.5">
                      {s.subLinks.map((sub) => (
                        <li key={sub.href}>
                          <Link href={sub.href} onClick={close} aria-current={isCurrent(sub.href) ? "page" : undefined} className={cn(linkClass(sub.href), "py-2 pl-11 text-sm")}>
                            {sub.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </nav>
          <p className="border-t border-blush-deep px-5 py-4 text-xs leading-relaxed text-ink-soft">
            Portfolio demo. All people, companies and numbers are fictional.
          </p>
        </div>
      </dialog>

      <main id="content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8 lg:px-8">{children}</main>

      <footer data-shell-chrome className="border-t border-blush-deep px-4 py-6 text-center text-xs text-ink-soft">
        Built by Ciera Grace Consulting. Demo data only.
      </footer>
    </>
  );
}
