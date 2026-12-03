import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { isDue, type Item } from "../lib/quiz";
import { DomainBars, questionText, type Ctx } from "./Shared";

// Progress: coverage and accuracy per domain, what is due for review, and the latest answers.
export default function Stats({ items, ctx, onBack }: { items: Item[]; ctx: Ctx; onBack: () => void }) {
  const t = ctx.t;
  const now = Date.now();
  const byId = new Map(items.map((q) => [q.id, q]));
  const domains = [...new Set(items.map((q) => q.domain))];
  const own = (d: string) => items.filter((q) => q.domain === d).map((q) => ctx.stats.get(q.id));

  const coverage = domains.map((domain) => {
    const s = own(domain);
    const done = s.filter(Boolean).length;
    return { domain, value: (done / s.length) * 100, label: `${done} / ${s.length}` };
  });
  const accuracy = domains.map((domain) => {
    const s = own(domain).filter((x) => x !== undefined);
    const attempts = s.reduce((n, x) => n + x.attempts, 0);
    const corrects = s.reduce((n, x) => n + x.corrects, 0);
    const pct = attempts ? Math.round((corrects / attempts) * 100) : 0;
    return { domain, value: pct, label: attempts ? `${pct}% (${corrects} / ${attempts})` : "—" };
  });
  const due = items.filter((q) => isDue(ctx.stats.get(q.id), now)).length;
  // Latest answer per question, newest first.
  const recent = [...ctx.stats].sort((a, b) => b[1].lastAt - a[1].lastAt).slice(0, 30);

  return (
    <div className="grid gap-4">
      <div>
        <Button variant="outline" onClick={onBack}>
          {t.back}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Badge>{t.dueToday(due)}</Badge>
        <Badge variant="secondary">{t.bookmarkedCount(ctx.bookmarks.size)}</Badge>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t.accuracy}</CardTitle>
        </CardHeader>
        <CardContent>
          <DomainBars rows={accuracy} ctx={ctx} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t.coverage}</CardTitle>
        </CardHeader>
        <CardContent>
          <DomainBars rows={coverage} ctx={ctx} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t.recent}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm">
          {recent.length === 0 && <p className="text-muted-foreground">{t.none}</p>}
          {recent.map(([id, s]) => {
            const q = byId.get(id);
            return (
              <div key={id} className="flex items-start gap-2 border-b pb-2 last:border-0">
                <Badge variant={s.lastCorrect ? "secondary" : "destructive"} className="shrink-0">
                  {s.lastCorrect ? t.correct : t.incorrect}
                </Badge>
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="line-clamp-2">{q ? questionText(q, ctx.lang) : `#${id}`}</span>
                  <span className="text-xs text-muted-foreground">{t.date(s.lastAt)}</span>
                </span>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
