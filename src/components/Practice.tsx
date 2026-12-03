import { useState } from "preact/hooks";
import { CircleAlert } from "lucide-preact";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./ui/card";
import { Progress } from "./ui/progress";
import { newAttemptId, shuffle, type Item, type Result } from "../lib/quiz";
import Options from "./Options";
import Review from "./Review";
import { BookmarkButton, Explanation, QuestionMeta, questionText, type Ctx } from "./Shared";

// One question at a time, graded and explained right after each answer.
export default function Practice({ exam, ctx, onDone }: { exam: Item[]; ctx: Ctx; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [selections, setSelections] = useState<number[][]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  // One id per question, reused if the same answer is sent again, so a retry is recorded once.
  const [attemptIds] = useState(() => exam.map(newAttemptId));
  // Option order is shuffled once per question and kept while moving around or switching language.
  const [orders] = useState(() => exam.map((q) => shuffle(q.options.map((_, i) => i))));
  // Ending early reviews only the questions answered so far; every answer is already saved.
  const [ended, setEnded] = useState(false);
  const t = ctx.t;

  if (index === exam.length || ended) {
    return <Review exam={exam.slice(0, results.length)} selections={selections} results={results} ctx={ctx} onDone={onDone} />;
  }

  const q = exam[index];
  const result = results[index];

  // "I don't know" sends no options: graded wrong, so the question comes back for review like a wrong answer.
  async function submit(answer: number[]) {
    setSending(true);
    setError("");
    setSelected(answer);
    try {
      const r = await ctx.grade(q.id, answer, attemptIds[index]);
      setSelections([...selections, answer]);
      setResults([...results, r]);
    } catch {
      setError(t.saveError);
    } finally {
      setSending(false);
    }
  }

  return (
    <Card>
      <CardHeader className="gap-3">
        <CardDescription className="flex flex-wrap items-center gap-2">
          {index + 1} / {exam.length}
          <QuestionMeta q={q} ctx={ctx} />
          <span className="ml-auto">
            <BookmarkButton id={q.id} ctx={ctx} />
          </span>
        </CardDescription>
        <Progress value={(index / exam.length) * 100} />
        <CardTitle className="text-base leading-relaxed whitespace-pre-wrap">{questionText(q, ctx.lang)}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <Options q={q} order={orders[index]} lang={ctx.lang} selected={selected} onChange={setSelected} correctAnswers={result?.correct_answers} />
        {error && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {result && <Explanation result={result} ctx={ctx} />}
      </CardContent>
      <CardFooter className="flex flex-col gap-2 sm:flex-row">
        {result ? (
          <Button
            size="lg"
            className="w-full sm:w-auto"
            onClick={() => {
              setIndex(index + 1);
              setSelected([]);
            }}
          >
            {index + 1 === exam.length ? t.results : t.next}
          </Button>
        ) : (
          <>
            <Button size="lg" className="w-full sm:w-auto" disabled={selected.length === 0 || sending} onClick={() => submit(selected)}>
              {t.submit}
            </Button>
            <Button size="lg" variant="outline" className="w-full sm:w-auto" disabled={sending} onClick={() => submit([])}>
              {t.dontKnow}
            </Button>
          </>
        )}
        <Button size="lg" variant="ghost" className="w-full sm:ml-auto sm:w-auto" disabled={sending} onClick={() => (results.length ? setEnded(true) : onDone())}>
          {t.endHere}
        </Button>
      </CardFooter>
    </Card>
  );
}
