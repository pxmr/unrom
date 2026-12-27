import { Link } from "react-router";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DirectorySearch } from "@/components/directory";
import { FaqSection } from "@/components/FaqSection";
import { PageHeader } from "@/components/PageHeader";
import { pageMeta } from "@/lib/seo";
import type { Route } from "./+types/install";

const GUIDE_PROJECTS = [
  {
    name: "LineageOS",
    indexUrl: "https://wiki.lineageos.org/devices/",
  },
  { name: "CalyxOS", indexUrl: "https://calyxos.org/install/" },
  { name: "/e/OS", indexUrl: "https://doc.e.foundation/devices" },
  { name: "GrapheneOS", indexUrl: "https://grapheneos.org/install/" },
];

export const meta: Route.MetaFunction = () => [
  ...pageMeta({
    title: "How to install a custom ROM on Android | unrom",
    description:
      "Find your device, choose a ROM that publishes a build for it, and follow that project's own install guide. unrom does not publish flashing steps.",
    path: "/install",
  }),
];

export default function InstallRoute() {
  return (
    <div className="flex flex-col gap-8">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Install" }]} />

      <PageHeader
        title="How to install a custom ROM"
        description="There is no single procedure. Find your device, choose a ROM that builds for it, then follow the guide that ROM project publishes for that exact device."
      />

      <div className="max-w-xl">
        <DirectorySearch
          action="/devices"
          q=""
          placeholder="Your phone's model or codename"
          ariaLabel="Find your device"
        />
      </div>

      <div className="flex max-w-[70ch] flex-col gap-8 text-sm leading-relaxed">
        <section aria-labelledby="steps" className="flex flex-col gap-3">
          <h2
            id="steps"
            className="font-heading text-xl font-bold tracking-tight"
          >
            The path through unrom
          </h2>
          <ol className="flex flex-col gap-3 text-muted-foreground">
            <li>
              <strong className="text-foreground">Find the device.</strong>{" "}
              Search by the model name on the box or by its codename, the short
              model code Android uses.{" "}
              <Link to="/devices" className="underline hover:text-foreground">
                Browse the device directory
              </Link>{" "}
              if the name is uncertain.
            </li>
            <li>
              <strong className="text-foreground">
                Pick a ROM on its page.
              </strong>{" "}
              The device page lists every project that publishes a build for the
              device, with the newest build date and the source that reports it.
              A project with no build for your device is not listed.
            </li>
            <li>
              <strong className="text-foreground">
                Open the project&apos;s guide.
              </strong>{" "}
              Where the project publishes an install guide for the device, the
              device–ROM page links it directly. Otherwise, follow the project
              page linked as the source; the project owns the instructions, and
              they change with the device and the Android version.
            </li>
          </ol>
        </section>

        <section aria-labelledby="guides" className="flex flex-col gap-2">
          <h2
            id="guides"
            className="font-heading text-xl font-bold tracking-tight"
          >
            Projects with install guides
          </h2>
          <p className="text-muted-foreground">
            These projects publish install documentation — an install page for
            each device they support, or one guide for every device. unrom links
            the exact guide from the device–ROM page where it can; the index is
            the fallback when a device is not listed in the dataset.
          </p>
          <ul className="flex flex-col gap-1">
            {GUIDE_PROJECTS.map((project) => (
              <li key={project.name}>
                <a
                  href={project.indexUrl}
                  target="_blank"
                  rel="noopener"
                  className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
                >
                  {project.name} install guides
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="no-steps" className="flex flex-col gap-2">
          <h2
            id="no-steps"
            className="font-heading text-xl font-bold tracking-tight"
          >
            Why this page has no steps
          </h2>
          <p className="text-muted-foreground">
            Bootloader commands, recovery images and partition layouts differ by
            device, by ROM and by Android version. A generic step list copied
            here would be wrong for most readers within a release, and
            installing the wrong image can brick a phone. The project that
            builds the ROM tests the instructions against the build it ships;
            that page is the one to follow.
          </p>
          <p className="text-muted-foreground">
            The dataset still answers the question before the guide: whether the
            device can be unlocked, which ROMs publish a build for it, and
            whether the bootloader can be locked again afterwards. Those facts
            are on{" "}
            <Link to="/devices" className="underline hover:text-foreground">
              the device page
            </Link>
            . Use the{" "}
            <Link
              to="/rom-compatibility"
              className="underline hover:text-foreground"
            >
              compatibility checker
            </Link>{" "}
            to cross-check ROMs and devices,{" "}
            <Link
              to="/choose-device"
              className="underline hover:text-foreground"
            >
              compare documented device support
            </Link>
            , and read{" "}
            <Link to="/methodology" className="underline hover:text-foreground">
              the methodology
            </Link>
            .
          </p>
        </section>

        <FaqSection
          id="install-faq"
          items={[
            {
              question: "Do I need root to install a custom ROM?",
              answer:
                "unrom does not provide flashing steps, and requirements vary by device and project. Follow the install guide the project publishes for your exact model.",
            },
            {
              question: "Can I install a custom ROM on any Android phone?",
              answer: (
                <>
                  No. A project must publish a build for your device or
                  codename, and bootloader policy and device quirks matter.
                  Check{" "}
                  <Link
                    to="/rom-compatibility"
                    className="underline hover:text-foreground"
                  >
                    the compatibility checker
                  </Link>{" "}
                  and{" "}
                  <Link
                    to="/devices"
                    className="underline hover:text-foreground"
                  >
                    the device directory
                  </Link>
                  .
                </>
              ),
            },
            {
              question: "Will banking apps work after installing a custom ROM?",
              answer:
                "unrom does not track banking-app or Play Integrity status. It depends on the ROM, device and setup and is not guaranteed; check the project and community documentation.",
            },
            {
              question: "Why does unrom not host ROM downloads?",
              answer: (
                <>
                  unrom links official project sources and install guides
                  instead of mirroring builds. The product is access to the
                  data; see{" "}
                  <Link to="/data" className="underline hover:text-foreground">
                    the open data and API
                  </Link>
                  .
                </>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
}
