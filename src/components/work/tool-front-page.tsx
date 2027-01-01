import type { Metadata } from "next";

import { PageHeader } from "@/components/content/page-header";
import { pageMetadata, pageTitle } from "@/lib/metadata";
import { toolById, type ToolId } from "@/lib/tools";
import { TOOL_ITEMS } from "./content";
import { ToolLinks } from "./tool-links";

/**
 * A tool's front page at its own short address (/veritas, /riverbank), for tools whose app runs on another host: what
 * it does, then its links. Everything shown comes from the registry and Work's tool list, so it can't drift. No page
 * links here, and it is noindex and not in the sitemap or PAGES; scripts/postbuild.mjs lists it in FRONT_ROUTES.
 * It never claims the app is waking: only the visitor's press on the host's own page does that.
 */
export function ToolFrontPage({ id }: { id: ToolId }) {
  const { tool, item } = entry(id);
  return (
    <PageHeader title={tool.name} lede={tool.sentence} meta="A personal project by Abhay Kumar.">
      <p className="max-w-measure">{item.detail}</p>
      <div className="mt-6">
        <ToolLinks tool={tool} source={item.source} />
      </div>
    </PageHeader>
  );
}

export function toolFrontMetadata(id: ToolId): Metadata {
  const { tool } = entry(id);
  return {
    ...pageMetadata({ title: pageTitle(tool.name), description: tool.sentence, path: `/${id}` }),
    robots: { index: false, follow: true },
  };
}

function entry(id: ToolId) {
  const tool = toolById(id);
  const item = TOOL_ITEMS.find((t) => t.id === id);
  if (!tool || !item) throw new Error(`No tool "${id}"`);
  return { tool, item };
}
