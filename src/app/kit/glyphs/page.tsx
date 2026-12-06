import { ToolGlyph } from "@/components/tools/tool-glyph";
import { TOOLS } from "@/lib/tools";

export default function GlyphsKit() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="type-small mb-6">Tool glyphs</h1>
      <div className="grid gap-8">
        {TOOLS.map((t) => (
          <div key={t.id} className="grid gap-2">
            <span className="type-small text-muted-foreground">{t.name}</span>
            <div className="flex items-end gap-10">
              <ToolGlyph toolId={t.id} height={48} />
              <ToolGlyph toolId={t.id} height={96} />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
