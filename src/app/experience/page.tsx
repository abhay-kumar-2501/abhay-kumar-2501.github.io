import { pageMetadata, pageTitle } from "@/lib/metadata";
import { PAGES } from "@/lib/site";
import { PageHeader } from "@/components/content/page-header";
import { Section } from "@/components/content/section";
import { NextPage } from "@/components/site/page-end";
import { ResumeButton } from "@/components/site/resume";
import { Education } from "@/components/experience/education";
import { ExperienceList } from "@/components/experience/experience-list";
import { Skills } from "@/components/experience/skills";
import { ExperienceTimeline } from "@/components/experience/timeline";

export const metadata = pageMetadata({
  title: pageTitle("Experience"),
  description:
    "Education, research, employment and campus involvement from Abhay Kumar, a Penn State finance and economics student.",
  path: "/experience",
});

export default function Page() {
  return (
    <>
      <PageHeader
        title="Experience"
        lede="Education, research, employment and campus involvement since I started at Penn State in 2024."
      >
        <div data-print="hide">
          <ResumeButton />
        </div>
      </PageHeader>

      <ExperienceTimeline />

      {/* Section ids (edu-h, time-h, notes-h) are kept: other pages link to them. */}
      <Section id="edu-h" title="Education" className="scroll-mt-6">
        <Education />
      </Section>

      {/* Research keeps time-h, so old links to the roles land on the first group. */}
      <Section id="time-h" title="Research" className="scroll-mt-6">
        <ExperienceList group="research" />
      </Section>

      <Section id="jobs" title="Employment" className="scroll-mt-6">
        <ExperienceList group="jobs" />
      </Section>

      <Section id="involvement" title="Campus involvement" className="scroll-mt-6">
        <ExperienceList group="involvement" />
      </Section>

      <Section id="notes-h" title="Skills" className="scroll-mt-6">
        <Skills />
      </Section>

      <NextPage href={PAGES.about.href} title={PAGES.about.title} />
    </>
  );
}
