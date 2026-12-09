import { pageMetadata, pageTitle } from "@/lib/metadata";
import { PAGES } from "@/lib/site";
import { PageHeader } from "@/components/content/page-header";
import { Section } from "@/components/content/section";
import { NextPage } from "@/components/site/page-end";
import { ResumeButton } from "@/components/site/resume";
import { Education } from "@/components/record/education";
import { ExperienceList } from "@/components/record/experience";
import { Notes } from "@/components/record/notes";
import { RecordTimeline } from "@/components/record/timeline";

export const metadata = pageMetadata({
  title: pageTitle("Experience"),
  description:
    "Education, work, research, clubs and volunteering from Abhay Kumar, a Penn State finance and economics student, in the order it happened.",
  path: "/record",
});

export default function Page() {
  return (
    <>
      <PageHeader
        title="Experience"
        lede="Education, work, research, clubs and volunteering since I started at Penn State in 2024."
      >
        <div data-print="hide">
          <ResumeButton />
        </div>
      </PageHeader>

      <RecordTimeline />

      {/* Section ids (edu-h, time-h, notes-h) are kept: other pages link to them. */}
      <Section id="edu-h" title="Education" className="scroll-mt-6">
        <Education />
      </Section>

      <Section id="time-h" title="Experience" className="scroll-mt-6">
        <ExperienceList />
      </Section>

      <Section id="notes-h" title="Honors and skills" className="scroll-mt-6">
        <Notes />
      </Section>

      <NextPage href={PAGES.about.href} title={PAGES.about.title} />
    </>
  );
}
