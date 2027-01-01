import { pageMetadata, pageTitle } from "@/lib/metadata";
import { PAGES } from "@/lib/site";
import { PageHeader } from "@/components/content/page-header";
import { Section } from "@/components/content/section";
import { NextPage } from "@/components/site/page-end";
import { ResumeButton } from "@/components/site/resume";
import { Education } from "@/components/experience/education";
import { ExperienceList } from "@/components/experience/experience-list";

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
      />

      {/* Section ids (edu-h, time-h, jobs, involvement, notes-h) are kept: other pages link to them. */}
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

      {/* notes-h (once Skills) is now the closing line: the résumé holds the honors, coursework and skills. */}
      <div id="notes-h" className="mt-section scroll-mt-6">
        <p className="max-w-measure">The full details are in my résumé.</p>
        <div data-print="hide" className="mt-6">
          <ResumeButton />
        </div>
      </div>

      <NextPage href={PAGES.about.href} title={PAGES.about.title} />
    </>
  );
}
