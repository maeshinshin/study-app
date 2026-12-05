import { useEffect, useState } from "preact/hooks";
import { CircleAlert } from "lucide-preact";
import { Alert, AlertDescription } from "./ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "./ui/alert-dialog";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./ui/card";
import config from "study-app:config";
import { newAttemptId, shuffle, type Item, type Result } from "../lib/quiz";
import Options from "./Options";
import Review from "./Review";
import { BookmarkButton, QuestionMeta, questionText, type Ctx } from "./Shared";

// Timed exam: answers can be changed freely and are graded together at the end (or when time runs out).
export default function Exam({ exam, minutes, ctx, onDone }: { exam: Item[]; minutes: number; ctx: Ctx; onDone: () => void }) {
  const [deadline] = useState(() => Date.now() + minutes * 60 * 1000);
  const [now, setNow] = useState(Date.now());
  const [index, setIndex] = useState(0);
  const [selections, setSelections] = useState<number[][]>(() => exam.map(() => []));
  const [results, setResults] = useState<Result[] | null>(null);
  const [grading, setGrading] = useState(false);
  const [error, setError] = useState("");
  // Fixed per question for this exam, so grading again after a failure does not record answers twice.
  const [attemptIds] = useState(() => exam.map(newAttemptId));
  // Option order is shuffled once per question and kept while moving around or switching language.
  const [orders] = useState(() => exam.map((q) => shuffle(q.options.map((_, i) => i))));
  const t = ctx.t;
  const left = Math.max(0, deadline - now);

  async function finish() {
    if (grading) return;
    setGrading(true);
    setError("");
    try {
      // Unanswered questions are graded too, so they count as wrong in the history.
      setResults(await Promise.all(exam.map((q, i) => ctx.grade(q.id, selections[i], attemptIds[i]))));
    } catch {
      setError(t.saveError);
      setGrading(false);
    }
  }

  useEffect(() => {
    if (results) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [results]);

  useEffect(() => {
    if (left === 0 && !results && !grading) finish();
  }, [left]);

  if (results) {
    return <Review exam={exam} selections={selections} results={results} passPercent={config.passPercent} ctx={ctx} onDone={onDone} />;
  }

  const q = exam[index];
  const unanswered = selections.filter((s) => s.length === 0).length;
  const mins = Math.floor(left / 60000);
  const seconds = Math.floor((left % 60000) / 1000);

  return (
    <div className="grid gap-4">
      <div className="sticky top-0 z-10 flex items-center justify-between rounded-lg border bg-background/95 px-3 py-2 backdrop-blur">
        <span className="text-sm text-muted-foreground">{t.timeLeft}</span>
        <span role="timer" className={"font-mono text-lg tabular-nums " + (left < 5 * 60000 ? "text-destructive" : "")}>
          {mins}:{String(seconds).padStart(2, "0")}
        </span>
      </div>
      <Card>
        <CardHeader className="gap-3">
          <CardDescription className="flex flex-wrap items-center gap-2">
            {index + 1} / {exam.length}
            <QuestionMeta q={q} ctx={ctx} />
            <span className="ml-auto">
              <BookmarkButton id={q.id} ctx={ctx} />
            </span>
          </CardDescription>
          <CardTitle className="text-base leading-relaxed whitespace-pre-wrap">{questionText(q, ctx.lang)}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <Options
            q={q}
            order={orders[index]}
            lang={ctx.lang}
            selected={selections[index]}
            onChange={(s) => setSelections(selections.map((old, i) => (i === index ? s : old)))}
          />
          {error && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
        <CardFooter className="flex gap-2">
          <Button variant="outline" size="lg" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            {t.prev}
          </Button>
          <Button variant="outline" size="lg" disabled={index === exam.length - 1} onClick={() => setIndex(index + 1)}>
            {t.next}
          </Button>
        </CardFooter>
      </Card>
      <nav aria-label="Questions" className="grid grid-cols-10 gap-1">
        {exam.map((x, i) => (
          <button
            key={x.id}
            type="button"
            aria-current={i === index ? "step" : undefined}
            onClick={() => setIndex(i)}
            className={
              "relative h-8 rounded text-xs tabular-nums " +
              (i === index ? "ring-2 ring-ring " : "") +
              (selections[i].length ? "bg-primary text-primary-foreground" : "border")
            }
          >
            {i + 1}
            {ctx.bookmarks.has(x.id) && <span className="absolute top-0 right-0.5 text-[8px] text-amber-500">★</span>}
          </button>
        ))}
      </nav>
      {unanswered === 0 ? (
        <Button size="lg" variant="destructive" disabled={grading} onClick={finish}>
          {grading ? t.grading : t.finishExam}
        </Button>
      ) : (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="lg" variant="destructive" disabled={grading}>
              {grading ? t.grading : t.finishExam}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.finishExam}</AlertDialogTitle>
              <AlertDialogDescription>{t.confirmFinish(unanswered)}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.keepGoing}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={finish}>
                {t.finishExam}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
