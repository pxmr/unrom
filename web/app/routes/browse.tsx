import { Link } from "react-router";
import { AnswerCard } from "@/components/AnswerCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { BrowseMenuCards } from "@/components/MenuCards";
import { PageHeader } from "@/components/PageHeader";
import { errorMeta, pageMeta } from "@/lib/seo";
import type { Route } from "./+types/browse";

export const meta: Route.MetaFunction = ({ error }) => {
  if (error) return errorMeta();
  return pageMeta({
    title: "Browse the Android device and ROM data | unrom",
    description:
      "The full device directory, brands, custom ROMs, the compatibility index and the open dataset behind unrom.",
    path: "/browse",
  });
};

export default function BrowseRoute() {
  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Browse" }]} />

      <PageHeader
        title="Browse"
        description="The rest of the catalogue: every device, brand and ROM, the compatibility index, and the data behind unrom."
      />

      <AnswerCard title="What you can browse here">
        <p>
          Start from{" "}
          <Link to="/devices" className="underline hover:text-foreground">
            all devices
          </Link>
          , a{" "}
          <Link to="/brands" className="underline hover:text-foreground">
            brand
          </Link>
          , or the{" "}
          <Link to="/roms" className="underline hover:text-foreground">
            custom ROM catalogue
          </Link>
          . The{" "}
          <Link
            to="/rom-compatibility"
            className="underline hover:text-foreground"
          >
            compatibility checker
          </Link>{" "}
          lists each device–ROM option with its source,{" "}
          <Link to="/device-groups" className="underline hover:text-foreground">
            device groups
          </Link>{" "}
          collect documented properties, and{" "}
          <Link to="/data" className="underline hover:text-foreground">
            the data page
          </Link>{" "}
          links every export and the API.
        </p>
      </AnswerCard>

      <section
        aria-labelledby="browse-surfaces"
        className="flex flex-col gap-3"
      >
        <h2
          id="browse-surfaces"
          className="font-heading text-2xl font-bold tracking-tight"
        >
          Ways to browse the catalogue
        </h2>
        <BrowseMenuCards
          onNavigate={() => {}}
          className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        />
      </section>
    </div>
  );
}
