import { useCallback, useEffect, useRef, useState } from "react";
import { NavLink } from "react-router";
import { NAV_ICONS, NAV_ITEMS, NAV_PRELOADS, type NavKind } from "@/lib/nav";
import { BrowseMenuCards } from "@/components/MenuCards";
import { cn } from "@/lib/utils";

/**
 * One header-width panel shared by the sections that have shortcuts. The
 * trigger opens the whole index, so Brands and Data are one hover away instead
 * of living in a submenu; the cards are the shortcuts and the All X card is the
 * full index. Devices is the directory itself and opens no panel.
 */
export default function SiteNav() {
  const [active, setActive] = useState<NavKind | null>(null);
  // The panel stays mounted for one short exit, like the prototype, so a
  // pointer leaving the menu sees it leave rather than vanish.
  const [closing, setClosing] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const linkRefs = useRef<Partial<Record<NavKind, HTMLAnchorElement | null>>>(
    {},
  );
  const panelRef = useRef<HTMLDivElement>(null);
  const focusOnOpen = useRef(false);
  const closeTimer = useRef<number | null>(null);
  const hideTimer = useRef<number | null>(null);

  const close = useCallback(() => {
    if (hideTimer.current) return;
    setClosing(true);
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    hideTimer.current = window.setTimeout(
      () => {
        hideTimer.current = null;
        setActive(null);
        setClosing(false);
      },
      reduce ? 0 : 150,
    );
  }, []);

  useEffect(() => {
    if (!active) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        const target = linkRefs.current[active];
        close();
        target?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [active, close]);

  useEffect(
    () => () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    },
    [],
  );

  // Keyboard users open the panel with ArrowDown; move focus into it so the
  // next Tab walks the shortcuts instead of the other triggers.
  useEffect(() => {
    if (active && focusOnOpen.current) {
      focusOnOpen.current = false;
      panelRef.current?.focus();
    }
  }, [active]);

  const clearClose = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
  };

  const open = (kind: NavKind) => {
    if (kind !== "browse") return;
    clearClose();
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = null;
    setClosing(false);
    setActive(kind);
  };

  const scheduleClose = () => {
    clearClose();
    closeTimer.current = window.setTimeout(close, 160);
  };

  const move = (kind: NavKind, direction: 1 | -1) => {
    const index = NAV_ITEMS.findIndex((item) => item.kind === kind);
    const next =
      NAV_ITEMS[(index + direction + NAV_ITEMS.length) % NAV_ITEMS.length];
    linkRefs.current[next.kind]?.focus();
    if (!active) return;
    if (next.kind !== "browse") {
      close();
      return;
    }
    open(next.kind);
  };

  return (
    <nav
      ref={navRef}
      aria-label="Main"
      data-nojs-hide
      className="relative ml-1.5 hidden items-center gap-0.5 min-[961px]:flex"
      onMouseEnter={clearClose}
      onMouseLeave={scheduleClose}
      onBlur={(event) => {
        if (!navRef.current?.contains(event.relatedTarget as Node)) {
          close();
        }
      }}
    >
      {NAV_ITEMS.map((item) => {
        const isOpen = active === item.kind && !closing;
        // Find and Choose are pages; Browse opens the secondary shortcut
        // panel.
        const opensPanel = item.kind === "browse";
        const Icon = NAV_ICONS[item.kind];
        return (
          <div key={item.to} className="flex items-center">
            <NavLink
              ref={(element) => {
                linkRefs.current[item.kind] = element;
              }}
              to={item.to}
              prefetch="viewport"
              aria-expanded={opensPanel ? isOpen : undefined}
              aria-controls={opensPanel && isOpen ? "mega-menu" : undefined}
              onClick={close}
              onPointerEnter={() => {
                void NAV_PRELOADS[item.to]?.().catch(() => {});
              }}
              // Open on real pointer movement, not `mouseenter`: browsers re-fire
              // hover when layout or scroll changes under a stationary pointer,
              // which made the panel pop open after navigation.
              onPointerMove={() => {
                if (!opensPanel || active === item.kind) return;
                open(item.kind);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  if (!opensPanel) return;
                  event.preventDefault();
                  focusOnOpen.current = true;
                  open(item.kind);
                } else if (event.key === "ArrowRight") {
                  event.preventDefault();
                  move(item.kind, 1);
                } else if (event.key === "ArrowLeft") {
                  event.preventDefault();
                  move(item.kind, -1);
                }
              }}
              className={({ isActive }) =>
                cn(
                  "inline-flex items-center gap-1.5 rounded-full px-[13px] py-[7px] text-sm font-[650] tracking-[-0.01em] leading-[1.6] transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : isOpen
                      ? "bg-[color-mix(in_srgb,var(--panel)_55%,var(--card))] text-foreground"
                      : "text-foreground/70 hover:bg-muted hover:text-foreground",
                )
              }
            >
              {Icon && <Icon className="size-4 shrink-0" aria-hidden="true" />}
              {item.label}
            </NavLink>
          </div>
        );
      })}

      {active && (
        <div
          ref={panelRef}
          id="mega-menu"
          tabIndex={-1}
          className="pointer-events-none fixed inset-x-0 top-16 z-20 outline-none"
        >
          {/* The wrapper spans the viewport for layout but must not be a hit
              target: as a descendant of the nav it would otherwise keep the
              pointer "inside" the nav, so the menu could not close when the
              pointer moved to either side of the panel. Only the panel's own
              width is interactive, and its top padding stays inside the
              trigger-to-panel bridge. */}
          <div className="pointer-events-none mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div
              className="pointer-events-auto pt-2"
              onMouseEnter={() => open(active)}
              onMouseLeave={scheduleClose}
            >
              <MegaPanel active={active} closing={closing} onNavigate={close} />
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}

/** Each trigger gets its own section, and the data one footer line away. */
function MegaPanel({
  active,
  closing,
  onNavigate,
}: {
  active: NavKind;
  closing: boolean;
  onNavigate: () => void;
}) {
  return (
    <div
      className={cn(
        "mega-panel max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-2xl border border-border bg-card p-3.5 shadow-[0_18px_40px_-20px_rgba(23,24,21,0.22)]",
        closing && "is-closing",
      )}
    >
      {active === "browse" && <BrowsePanel onNavigate={onNavigate} />}
    </div>
  );
}

function BrowsePanel({ onNavigate }: { onNavigate: () => void }) {
  return <BrowseMenuCards onNavigate={onNavigate} className="grid-cols-3" />;
}
