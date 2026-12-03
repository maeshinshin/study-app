import { Star } from "lucide-preact";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Progress } from "./ui/progress";
import type { Lang, Text } from "../lib/i18n";
import type { Item, Result, Stat } from "../lib/quiz";

// Everything the screens share: language, the user's history, bookmarks and the API calls.
export type Ctx = {
  t: Text;
  lang: Lang;
  stats: Map<number, Stat>;
  bookmarks: Set<number>;
  toggleBookmark: (id: number) => void;
  grade: (id: number, selected: number[], attemptId: number) => Promise<Result>;
};

export function BookmarkButton({ id, ctx }: { id: number; ctx: Ctx }) {
  const on = ctx.bookmarks.has(id);
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-pressed={on}
      aria-label={on ? ctx.t.unbookmark : ctx.t.bookmark}
      title={on ? ctx.t.unbookmark : ctx.t.bookmark}
      onClick={() => ctx.toggleBookmark(id)}
    >
      <Star fill={on ? "currentColor" : "none"} className={on ? "text-amber-500" : ""} />
    </Button>
  );
}

export function QuestionMeta({ q, ctx }: { q: Item; ctx: Ctx }) {
  const s = ctx.stats.get(q.id);
  return (
    <>
      <Badge variant="secondary">{ctx.t.domain(q.domain)}</Badge>
      {q.question_type === "multiple-choice" && <Badge variant="outline">{ctx.t.selectN(q.answer_count)}</Badge>}
      {s && <Badge variant="outline">{ctx.t.before(s.corrects, s.attempts)}</Badge>}
    </>
  );
}

export function questionText(q: Item, lang: Lang) {
  return (lang === "ja" && q.ja?.question) || q.question;
}

export function Explanation({ result, ctx }: { result: Result; ctx: Ctx }) {
  return (
    <div className="grid gap-2 rounded-lg bg-muted p-3 text-sm leading-relaxed">
      <strong>{result.correct ? ctx.t.correct : ctx.t.incorrect}</strong>
      <p>{(ctx.lang === "ja" && result.explanation_ja) || result.explanation}</p>
      {result.sources?.map((s) => (
        <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="break-words text-primary underline">
          {s.name}
        </a>
      ))}
    </div>
  );
}

export function DomainBars({ rows, ctx }: { rows: { domain: string; value: number; label: string }[]; ctx: Ctx }) {
  return (
    <div className="grid gap-4">
      {rows.map((r) => (
        <div key={r.domain} className="grid gap-1">
          <div className="flex justify-between gap-2">
            <span>{ctx.t.domain(r.domain)}</span>
            <span className="shrink-0 tabular-nums">{r.label}</span>
          </div>
          <Progress value={r.value} />
        </div>
      ))}
    </div>
  );
}
