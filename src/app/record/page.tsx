import { DownloadSimple } from "@phosphor-icons/react/dist/ssr";

import { pageMetadata, pageTitle } from "@/lib/metadata";
import { PAGES, RESUME_BUTTON_LABEL, RESUME_PATH } from "@/lib/site";
import { PageHeader } from "@/components/content/page-header";
import { Section } from "@/components/content/section";
import { NextPage } from "@/components/site/page-end";
import { Button } from "@/components/ui/button";
import { Education } from "@/components/record/education";
import { ExperienceList } from "@/components/record/experience";
import { Notes } from "@/components/record/notes";
import { RecordTimeline } from "@/components/record/timeline";

export const metadata = pageMetadata({
  title: pageTitle("Record"),
  description:
    "Education, research, leadership and service from Abhay Kumar, Penn State finance and economics student, in the order it happened.",
  path: "/record",
});

export default function Page() {
  return (
    <>
      <PageHeader
        title="The Record"
        lede="Two years of work, in the order it happened: a campus job, research, clubs and volunteering."
      >
        <div data-print="hide">
          <Button asChild>
            <a href={RESUME_PATH} download>
              <DownloadSimple aria-hidden />
              {RESUME_BUTTON_LABEL}
            </a>
          </Button>
        </div>
      </PageHeader>

      <RecordTimeline />

      {/* Old section ids (edu-h, time-h, notes-h) are kept: other pages link to them. */}
      <Section id="edu-h" title="Education" sub="Where and what I study.">
        <Education />
      </Section>

      <Section id="time-h" title="Experience" sub="What I’ve done, in order, oldest first.">
        <ExperienceList />
      </Section>

      <Section id="notes-h" title="Notes" sub="Honors, skills and the rest.">
        <Notes />
      </Section>

      <NextPage href={PAGES.about.href} title={PAGES.about.title} />
    </>
  );
}
