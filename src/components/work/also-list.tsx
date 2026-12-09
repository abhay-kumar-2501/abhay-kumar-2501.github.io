import { TextLink } from "@/components/content/links";
import { ALSO_ITEMS } from "./content";

/** "Other experience": a plain list. Title and one sentence; a link to the Record entry where there is one. */
export function AlsoList() {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {ALSO_ITEMS.map((item) => (
        <li key={item.title} className="py-6">
          <div className="max-w-measure">
            <h3>{item.title}</h3>
            <p className="mt-2">{item.sentence}</p>
            {item.anchor && (
              <p className="mt-2 type-small">
                <TextLink href={`/record#${item.anchor}`}>
                  In the Record<span className="sr-only">: {item.title}</span>
                </TextLink>
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
