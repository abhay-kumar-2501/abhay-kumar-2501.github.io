import { TextLink } from "@/components/content/links";
import { ALSO_ITEMS } from "./content";

/**
 * "Also on file" (plan §5): a plain list. Title (h4) and one sentence on the left, the link to the entry on the
 * Record right-aligned in columns 10–12 (under the sentence on mobile).
 */
export function AlsoList() {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {ALSO_ITEMS.map((item) => (
        <li key={item.title} className="grid grid-cols-1 gap-x-6 gap-y-2 py-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <h3 className="type-h4">{item.title}</h3>
            <p className="mt-2 max-w-measure">{item.sentence}</p>
          </div>
          <p className="type-small lg:col-span-3 lg:col-start-10 lg:pt-[0.3em] lg:text-right">
            <TextLink href={`/record#${item.anchor}`}>
              In the Record<span className="sr-only">: {item.title}</span>
            </TextLink>
          </p>
        </li>
      ))}
    </ul>
  );
}
