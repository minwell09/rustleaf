import type { OutlineItem } from "../types";

const SECTION_RE =
  /^\s*\\(part|chapter|section|subsection|subsubsection)\*?\{([^}]+)\}/;

const LEVEL_MAP: Record<string, number> = {
  part: 0,
  chapter: 1,
  section: 2,
  subsection: 3,
  subsubsection: 4,
};

export function extractLatexOutline(source: string): OutlineItem[] {
  const items: OutlineItem[] = [];
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const match = SECTION_RE.exec(lines[i]);
    if (match) {
      items.push({
        level: LEVEL_MAP[match[1]] ?? 2,
        title: match[2].replace(/\\textbf\{([^}]*)\}/g, "$1").trim(),
        line: i + 1,
      });
    }
  }
  return items;
}
