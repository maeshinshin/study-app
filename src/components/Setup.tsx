import { ChartColumn, LogOut } from "lucide-preact";
import { useEffect, useState } from "preact/hooks";
import { Button } from "./ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./ui/card";
import { Checkbox } from "./ui/checkbox";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";
import config from "study-app:config";
import { isDue, shuffle, status, type Item, type Status } from "../lib/quiz";
import type { Ctx } from "./Shared";

type Mode = "all" | "new" | "due" | "weak" | "bookmarked";
const MODES: Mode[] = ["all", "new", "due", "weak", "bookmarked"];

// Practice settings survive reloads for an hour after the page was last used (per browser, nothing goes to D1).
const SETTINGS_KEY = "practice-settings";
const SETTINGS_TTL = 60 * 60 * 1000;
type Settings = { picked: string[]; modes: Mode[]; count: number };

function loadSettings(domains: string[]): Settings | null {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
    if (!s || !(Date.now() - s.savedAt < SETTINGS_TTL)) return null;
    const picked = Array.isArray(s.picked) ? domains.filter((d) => s.picked.includes(d)) : [];
    const modes = Array.isArray(s.modes) ? MODES.filter((m) => s.modes.includes(m)) : [];
    if (!picked.length || !modes.length) return null;
    // An emptied count box is saved as 0; keep the rest and fall back to the default count.
    return { picked, modes, count: Number.isInteger(s.count) && s.count > 0 ? s.count : 20 };
  } catch {
    return null;
  }
}

// The timed exam at full length or cut down, keeping the real exam's time per question.
const SIZES = [1, 1 / 2, 1 / 4].map((f) => ({ questions: Math.round(config.questions * f), minutes: Math.round(config.minutes * f) }));

// Same colours in the bars, their legend and the matching practice filters. Unanswered is the bar's track.
const statusColor: Record<Status, string> = { ok: "bg-green-600", due: "bg-amber-500", wrong: "bg-red-600", new: "border bg-muted" };
const modeColor: Partial<Record<Mode, string>> = { due: statusColor.due, weak: statusColor.wrong };

// Start screen: pick domains and which questions to practise, or sit a timed exam.
export default function Setup(props: {
  items: Item[];
  email: string;
  ctx: Ctx;
  onPractice: (exam: Item[]) => void;
  onExam: (questions: number, minutes: number) => void;
  onStats: () => void;
}) {
  const { items, ctx } = props;
  const t = ctx.t;
  const domains = [...new Set(items.map((q) => q.domain))];
  const [saved] = useState(() => loadSettings(domains));
  const [picked, setPicked] = useState(saved?.picked ?? domains);
  const [modes, setModes] = useState<Mode[]>(saved?.modes ?? MODES);
  const [count, setCount] = useState(saved?.count ?? 20);
  const [size, setSize] = useState(0);
  const exam = SIZES[size];

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ picked, modes, count, savedAt: Date.now() }));
    } catch {}
  }, [picked, modes, count]);
  const now = Date.now();

  const tests: Record<Mode, (q: Item) => boolean> = {
    all: () => true,
    new: (q) => !ctx.stats.has(q.id),
    due: (q) => isDue(ctx.stats.get(q.id), now),
    weak: (q) => ctx.stats.get(q.id)?.lastCorrect === false,
    bookmarked: (q) => ctx.bookmarks.has(q.id),
  };
  // Checked filters add up; "all" matches every question, so checking it checks the rest and unchecking any other unchecks it.
  const pool = items.filter((q) => picked.includes(q.domain) && modes.some((m) => tests[m](q)));
  const toggleMode = (m: Mode, on: boolean) =>
    setModes(m === "all" ? (on ? MODES : []) : on ? [...modes, m] : modes.filter((x) => x !== m && x !== "all"));

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t.title}</CardTitle>
          <CardDescription className="break-all">{props.email}</CardDescription>
          <CardAction className="flex gap-1">
            <Button variant="outline" size="sm" onClick={props.onStats}>
              <ChartColumn />
              {t.stats}
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <a href="/cdn-cgi/access/logout">
                <LogOut />
                {t.signOut}
              </a>
            </Button>
          </CardAction>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.examMode}</CardTitle>
          <CardDescription>{t.examIntro(exam.questions, exam.minutes, config.passPercent)}</CardDescription>
        </CardHeader>
        <CardContent>
          <RadioGroup value={String(size)} onValueChange={(v) => setSize(Number(v))} className="grid gap-2 sm:grid-cols-3">
            {SIZES.map((s, i) => (
              <Label key={i} htmlFor={`size-${i}`} className="flex items-center gap-3 rounded-lg border p-3 font-normal">
                <RadioGroupItem value={String(i)} id={`size-${i}`} />
                {t.examSize(s.questions, s.minutes)}
              </Label>
            ))}
          </RadioGroup>
        </CardContent>
        <CardFooter>
          <Button size="lg" className="w-full sm:w-auto" onClick={() => props.onExam(exam.questions, exam.minutes)}>
            {t.startExam}
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.practice}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <fieldset className="grid gap-2">
            <legend className="mb-2 font-medium">{t.domains}</legend>
            {domains.map((d) => {
              const own = items.filter((q) => q.domain === d);
              const counts: Record<Status, number> = { ok: 0, due: 0, wrong: 0, new: 0 };
              for (const q of own) counts[status(ctx.stats.get(q.id), now)]++;
              return (
                <Label key={d} htmlFor={d} className="flex items-center gap-3 rounded-lg border p-3 font-normal">
                  <Checkbox
                    id={d}
                    checked={picked.includes(d)}
                    onCheckedChange={(on) => setPicked(on ? [...picked, d] : picked.filter((p) => p !== d))}
                  />
                  <span className="grid flex-1 gap-1">
                    <span>{t.domain(d)}</span>
                    <span aria-hidden="true" className="flex h-2 overflow-hidden rounded-full bg-muted">
                      {(["ok", "due", "wrong"] as const).map((k) => (
                        <span key={k} className={statusColor[k]} style={{ width: `${(counts[k] / own.length) * 100}%` }} />
                      ))}
                    </span>
                    <span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                      {(["ok", "due", "wrong", "new"] as const).map((k) => (
                        <span key={k} className="inline-flex items-center gap-1 tabular-nums">
                          <span aria-hidden="true" className={"size-2 rounded-full " + statusColor[k]} />
                          {t.statuses[k]} {counts[k]}
                        </span>
                      ))}
                    </span>
                  </span>
                </Label>
              );
            })}
          </fieldset>
          <fieldset className="grid gap-2">
            <legend className="mb-2 font-medium">{t.questions}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {MODES.map((m) => (
                <Label key={m} htmlFor={m} className="flex items-center gap-3 rounded-lg border p-3 font-normal">
                  <Checkbox id={m} checked={modes.includes(m)} onCheckedChange={(on) => toggleMode(m, on === true)} />
                  <span className="flex flex-1 items-center gap-2">
                    {modeColor[m] && <span aria-hidden="true" className={"size-2 rounded-full " + modeColor[m]} />}
                    {t.modes[m]}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {items.filter((q) => picked.includes(q.domain) && tests[m](q)).length}
                  </span>
                </Label>
              ))}
            </div>
            <Label htmlFor="count" className="mt-2 flex items-center gap-3 font-normal">
              {t.howMany}
              <Input
                id="count"
                type="number"
                inputMode="numeric"
                min={1}
                value={count}
                onInput={(e) => setCount(Number(e.currentTarget.value))}
                className="w-24"
              />
              <span className="text-muted-foreground">{t.of(pool.length)}</span>
            </Label>
          </fieldset>
        </CardContent>
        <CardFooter>
          <Button
            size="lg"
            className="w-full sm:w-auto"
            disabled={pool.length === 0 || count < 1}
            onClick={() => props.onPractice(shuffle(pool).slice(0, count))}
          >
            {t.start}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
