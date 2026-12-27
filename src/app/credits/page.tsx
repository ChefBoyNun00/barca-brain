import type { Metadata } from "next";
import { PageLoad } from "@/components/PageLoad";
import { SiteNav } from "@/components/SiteNav";
import { OUTLET_PHOTOS_SHOWN } from "@/config/news";
import { CONTACT_EMAIL } from "@/config/site";
import { T } from "@/i18n/language";
import { CreditsList } from "@/features/credits/CreditsList";

export const metadata: Metadata = {
  title: "Credits · Casa Barça",
  description: "Where Casa Barça's photos and data come from.",
};

export default function CreditsPage() {
  return (
    <>
      <SiteNav />
      <main className="page-gutter ov-plain flex-1 pt-10 pb-16" data-ground="night">
        <h1 className="section-title">
          <T k="credits.title" />
        </h1>
        <p className="mt-4 max-w-2xl">
          <T k="credits.disclaimer" />
        </p>
        {CONTACT_EMAIL && (
          <p className="mt-2 max-w-2xl">
            <T k="credits.contact" />{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr">
              {CONTACT_EMAIL}
            </a>
          </p>
        )}
        <h2 className="credits-heading">
          <T k="credits.data" />
        </h2>
        <p className="max-w-2xl">
          <T k="credits.dataBefore" />{" "}
          <a href="https://www.football-data.org" target="_blank" rel="noreferrer">
            football-data.org
          </a>
          <T k="credits.dataAfter" />
        </p>
        {/* football-data.org's terms ask for this exact line. */}
        <p className="mt-2 max-w-2xl">
          <T k="credits.attribution" />
        </p>
        <h2 className="credits-heading">
          <T k="credits.news" />
        </h2>
        <p className="max-w-2xl">
          <T k="credits.newsNote" />
        </p>
        <h2 className="credits-heading">
          <T k="credits.privacy" />
        </h2>
        <p className="max-w-2xl">
          <T k="credits.privacyNote" />
        </p>
        <h2 className="credits-heading">
          <T k="credits.photos" />
        </h2>
        <p className="max-w-2xl">
          <T k="credits.photosNote" />
          {OUTLET_PHOTOS_SHOWN && (
            <>
              {" "}
              <T k="credits.outletPhotos" />
            </>
          )}
        </p>
        <PageLoad label="loading.credits">
          <CreditsList />
        </PageLoad>
      </main>
    </>
  );
}
