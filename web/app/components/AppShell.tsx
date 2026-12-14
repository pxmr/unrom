import { Menu, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigation } from "react-router";
import { BrowseMenuCards } from "@/components/MenuCards";
import SiteNav from "@/components/SiteNav";
import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NAV_ICONS, NAV_ITEMS } from "@/lib/nav";
import { REPO_URL as GITHUB_URL } from "@/lib/repo";
import { useScrollFade } from "@/lib/use-scroll-fade";

interface Props {
  updatedAt?: string;
  updatedAtIso?: string;
  children: ReactNode;
}

const ODBL_URL = "https://opendatacommons.org/licenses/odbl/1-0/";

function MobileMenu() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const {
    ref: listRef,
    more: listHasMore,
    above: listHasAbove,
  } = useScrollFade<HTMLDivElement>();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="min-[961px]:hidden"
            aria-label="Open menu"
            data-nojs-hide
          />
        }
      >
        <Menu className="size-4" />
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="top-4 flex max-h-[calc(100dvh-2rem)] translate-y-0 flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-xl ring-0"
      >
        <DialogTitle className="sr-only">Menu</DialogTitle>

        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <Link
            to="/"
            onClick={close}
            className="rounded-md font-brand text-lg leading-none font-extrabold tracking-[-0.03em] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            unrom
          </Link>
          <DialogClose
            render={
              <Button
                variant="ghost"
                size="icon"
                className="-mr-2"
                aria-label="Close menu"
              />
            }
          >
            <X className="size-4" />
          </DialogClose>
        </div>

        <div
          ref={listRef}
          className={`no-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-3 pb-4 ${
            listHasMore ? "fade-scroll" : ""
          } ${listHasAbove ? "fade-scroll-top" : ""}`}
        >
          {/* The two product jobs, with the same glyphs as the header nav; the
              sheet's Browse cards carry their own. */}
          {NAV_ITEMS.filter((item) => item.kind !== "browse").map((item) => {
            const Icon = NAV_ICONS[item.kind];
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={close}
                className="mx-2 flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {Icon && (
                  <Icon
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                {item.label}
              </Link>
            );
          })}

          <SheetSection label="Browse">
            <BrowseMenuCards onNavigate={close} />
          </SheetSection>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SheetSection({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="px-2 pb-1 text-[14px] font-semibold text-muted-foreground">
        {label}
      </p>
      {children}
    </div>
  );
}

/** Appears only if the navigation takes longer than a frame or two. */
function DelayedBar() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 120);
    return () => window.clearTimeout(timer);
  }, []);

  return visible ? (
    <span
      aria-hidden="true"
      className="absolute inset-x-0 bottom-0 z-10 h-0.5 bg-brand"
    />
  ) : null;
}

/**
 * A delayed progress bar: instant navigations show nothing at all. The key
 * remounts the timer for each navigation.
 */
function NavigationProgress() {
  const navigation = useNavigation();
  if (navigation.state === "idle") return null;
  return <DelayedBar key={navigation.location?.key ?? "pending"} />;
}

export default function AppShell({ updatedAt, updatedAtIso, children }: Props) {
  const navigation = useNavigation();
  const { pathname } = useLocation();
  return (
    <TooltipProvider>
      <div className="flex min-h-svh flex-col bg-background">
        <header data-nosnippet className="sticky top-0 z-40 bg-background">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3.5 px-4 sm:px-6">
            <Link
              to="/"
              prefetch="viewport"
              className="flex items-baseline gap-[7px] rounded-full font-brand text-[1.25rem] leading-[1.6] font-extrabold tracking-[-0.035em] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="font-brand">unrom</span>
            </Link>

            {/* Remount per route so an open panel closes on navigation; the
                pointer can stay over the trigger while the page changes. */}
            <SiteNav key={pathname} />

            <div className="ml-auto flex items-center gap-2">
              <ModeToggle />
              <MobileMenu />
            </div>
          </div>
          <nav
            aria-label="Sections"
            className="nojs-nav mx-auto hidden w-full max-w-6xl flex-wrap items-center gap-x-5 gap-y-1 border-t border-border px-4 py-2 text-sm font-semibold"
          >
            <a href="/devices" className="text-foreground/70">
              Devices
            </a>
            <a href="/roms" className="text-foreground/70">
              Custom ROMs
            </a>
            <a href="/brands" className="text-foreground/70">
              Brands
            </a>
            <a href="/data" className="text-foreground/70">
              Data & API
            </a>
          </nav>
          <NavigationProgress />
        </header>

        <main
          id="content"
          tabIndex={-1}
          aria-busy={navigation.state !== "idle"}
          // The skip link focuses this wrapper. A browser outline around the
          // whole page is not a useful focus cue, and a click followed by a
          // keypress was drawing one; the scroll-margin keeps the content
          // clear of the sticky header when the skip link is used.
          className="flex-1 scroll-mt-16 py-6 outline-none"
        >
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            {children}
          </div>
        </main>

        <footer className="border-t border-border py-6 text-sm text-muted-foreground">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
            <p>
              Last updated{" "}
              {updatedAtIso ? (
                <time dateTime={updatedAtIso}>{updatedAt ?? "unknown"}</time>
              ) : (
                (updatedAt ?? "unknown")
              )}
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              {/* The directory links stay in the server-rendered footer now
                    that the entity sections live inside the Browse panel: the
                    URLs keep a site-wide internal link, not just a sitemap
                    entry. */}
              <nav
                aria-label="Directory"
                data-nosnippet
                className="flex flex-wrap items-center gap-4"
              >
                <Link
                  to="/devices"
                  prefetch="intent"
                  className="inline-flex min-h-11 items-center hover:text-foreground sm:min-h-0 sm:py-1"
                >
                  Devices
                </Link>
                <Link
                  to="/brands"
                  prefetch="intent"
                  className="inline-flex min-h-11 items-center hover:text-foreground sm:min-h-0 sm:py-1"
                >
                  Brands
                </Link>
                <Link
                  to="/roms"
                  prefetch="intent"
                  className="inline-flex min-h-11 items-center hover:text-foreground sm:min-h-0 sm:py-1"
                >
                  Custom ROMs
                </Link>
                <Link
                  to="/install"
                  prefetch="intent"
                  className="inline-flex min-h-11 items-center hover:text-foreground sm:min-h-0 sm:py-1"
                >
                  Install
                </Link>
              </nav>
              <nav
                aria-label="Project"
                data-nosnippet
                className="flex flex-wrap items-center gap-4"
              >
                <Link
                  to="/data"
                  prefetch="intent"
                  className="inline-flex min-h-11 items-center hover:text-foreground sm:min-h-0 sm:py-1"
                >
                  Data & API
                </Link>
                <Link
                  to="/methodology"
                  prefetch="intent"
                  className="inline-flex min-h-11 items-center hover:text-foreground sm:min-h-0 sm:py-1"
                >
                  Methodology
                </Link>
                <Link
                  to="/legal"
                  prefetch="intent"
                  className="inline-flex min-h-11 items-center hover:text-foreground sm:min-h-0 sm:py-1"
                >
                  Legal
                </Link>
                <a
                  href={ODBL_URL}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex min-h-11 items-center hover:text-foreground sm:min-h-0 sm:py-1"
                >
                  ODbL license
                </a>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex min-h-11 items-center hover:text-foreground sm:min-h-0 sm:py-1"
                >
                  GitHub
                </a>
              </nav>
            </div>
          </div>
        </footer>
      </div>
    </TooltipProvider>
  );
}
