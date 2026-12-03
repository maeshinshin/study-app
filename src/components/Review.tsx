import { ChevronDown } from "lucide-preact";
import { Badge } from "./ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./ui/collapsible";
import { Button } from "./ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "./ui/card";
import type { Item, Result } from "../lib/quiz";
import { BookmarkButton, DomainBars, Explanation, questionText, type Ctx } from "./Shared";

// Score, per-domain bars and every question with its explanation; used after practice and after an exam.
export default function Review(props: {
  exam: Item[];
  selections: number[][];
  results: Result[];
  passPercent?: number;
  ctx: Ctx;
  onDone: () => void;
}) {
  const { exam, selections, results, passPercent, ctx } = props;
  const t = ctx.t;
  const score = results.filter((r) => r.correct).length;
  const pct = Math.round((score / exam.length) * 100);
  const rows = [...new Set(exam.map((q) => q.domain))].map((domain) => {
    const own = exam.flatMap((q, i) => (q.domain === domain ? [results[i]] : []));
    const ok = own.filter((r) => r.correct).length;
    return { domain, value: (ok / own.length) * 100, label: `${ok} / ${own.length}` };
  });

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            {t.score(score, exam.length, pct)}
            {passPercent !== undefined && (
              <Badge variant={pct >= passPercent ? "default" : "destructive"}>{pct >= passPercent ? t.passed : t.failed}</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DomainBars rows={rows} ctx={ctx} />
        </CardContent>
        <CardFooter>
          <Button size="lg" className="w-full sm:w-auto" onClick={props.onDone}>
            {t.newExam}
          </Button>
        </CardFooter>
      </Card>
      {exam.map((q, i) => {
        const r = results[i];
        const options = (ctx.lang === "ja" && q.ja?.options) || q.options;
        const mine = selections[i].map((s) => options[s]);
        return (
          <Collapsible key={q.id} className="rounded-xl border bg-card p-4 text-sm">
            <CollapsibleTrigger className="group flex w-full cursor-pointer items-start gap-2 text-left">
              <Badge variant={r.correct ? "secondary" : "destructive"} className="shrink-0">
                {i + 1}. {r.correct ? t.correct : t.incorrect}
              </Badge>
              <span className="flex-1 whitespace-pre-wrap">{questionText(q, ctx.lang)}</span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-3 grid gap-2">
              <div className="flex justify-end">
                <BookmarkButton id={q.id} ctx={ctx} />
              </div>
              <p className="whitespace-pre-wrap">
                <span className="text-muted-foreground">{t.yourAnswer}: </span>
                {mine.length ? mine.join(" / ") : t.noAnswer}
              </p>
              <p className="whitespace-pre-wrap">
                <span className="text-muted-foreground">{t.correct}: </span>
                {r.correct_answers.map((c) => options[c]).join(" / ")}
              </p>
              <Explanation result={r} ctx={ctx} />
            </CollapsibleContent>
          </Collapsible>
        );
      })}
    </div>
  );
}
