import { DefinitionList } from "@/components/content/definition-list";

import { SKILLS } from "./data";

/** Skills: the résumé's two lines, Technical and Analysis, in its wording. The honors sit in Education. */
export function Skills() {
  return (
    <DefinitionList
      items={[
        { label: "Technical", value: SKILLS.technical },
        { label: "Analysis", value: SKILLS.analysis },
      ]}
    />
  );
}
