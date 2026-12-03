import { useEffect, useState } from "preact/hooks";
import { Button } from "./ui/button";
import { text, type Lang } from "../lib/i18n";
import config from "study-app:config";
import { pickExam, toStats, type Item, type ProgressRow, type Result } from "../lib/quiz";
import Exam from "./Exam";
import Practice from "./Practice";
import Setup from "./Setup";
import type { Ctx } from "./Shared";
import Stats from "./Stats";
import ThemeToggle from "./ThemeToggle";

type Data = { email: string; questions: Item[]; progress: ProgressRow[]; bookmarks: number[] };
type View = { name: "setup" } | { name: "stats" } | { name: "practice" | "exam"; exam: Item[] };

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem("lang");
    if (saved === "en" || saved === "ja") return saved;
  } catch {}
  return navigator.language.startsWith("ja") ? "ja" : "en";
}

// Loads the questions and this user's history, then hands off to one screen at a time.
export default function Quiz() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [data, setData] = useState<Data | null>(null);
  const [bookmarks, setBookmarks] = useState<Set<number>>(new Set());
  const [error, setError] = useState("");
  const [view, setView] = useState<View>({ name: "setup" });
  const t = text[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("lang", lang);
    } catch {}
  }, [lang]);

  async function load() {
    // Questions come from the build output (no D1 reads); only the user's own progress comes from D1.
    const [qs, me] = await Promise.all([fetch("/api/questions"), fetch("/api/me")]);
    const bad = [qs, me].find((r) => !r.ok);
    if (bad) return setError(`${t.loadError(bad.status)} ${await bad.text()}`);
    const d: Data = { ...(await me.json()), questions: await qs.json() };
    setData(d);
    setBookmarks(new Set(d.bookmarks));
  }

  useEffect(() => {
    load().catch(() => setError(t.unreachable));
  }, []);

  async function grade(id: number, selected: number[], attemptId: number): Promise<Result> {
    const res = await fetch("/api/answers", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question_id: id, selected, attempt_id: attemptId }),
    });
    if (!res.ok) throw new Error(String(res.status));
    return res.json();
  }

  function toggleBookmark(id: number) {
    const on = !bookmarks.has(id);
    const next = new Set(bookmarks);
    if (on) next.add(id);
    else next.delete(id);
    setBookmarks(next);
    fetch(`/api/bookmarks/${id}`, { method: on ? "PUT" : "DELETE" })
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
      })
      .catch(() => {
        setBookmarks(bookmarks);
        setError(t.saveError);
      });
  }

  const toolbar = (
    <div className="mb-3 flex items-center justify-end gap-2">
      <ThemeToggle />
      <div role="group" aria-label="Language" className="inline-flex rounded-lg border p-0.5">
        {(["en", "ja"] as const).map((l) => (
          <Button key={l} size="sm" variant={lang === l ? "secondary" : "ghost"} aria-pressed={lang === l} onClick={() => setLang(l)}>
            {l === "en" ? "EN" : "日本語"}
          </Button>
        ))}
      </div>
    </div>
  );
  const alert = error && (
    <p role="alert" className="mb-4 rounded-lg bg-destructive/10 p-3 text-destructive">
      {error}
    </p>
  );

  if (!data) {
    return (
      <>
        {toolbar}
        {alert || <p className="text-muted-foreground">{t.loading}</p>}
      </>
    );
  }

  const ctx: Ctx = { t, lang, stats: toStats(data.progress), bookmarks, toggleBookmark, grade };
  const done = () => {
    setView({ name: "setup" });
    load().catch(() => setError(t.unreachable));
  };

  return (
    <>
      {toolbar}
      {alert}
      {view.name === "setup" && (
        <Setup
          items={data.questions}
          email={data.email}
          ctx={ctx}
          onPractice={(exam) => setView({ name: "practice", exam })}
          onExam={() => setView({ name: "exam", exam: pickExam(data.questions, config.weights, config.questions) })}
          onStats={() => setView({ name: "stats" })}
        />
      )}
      {view.name === "stats" && <Stats items={data.questions} ctx={ctx} onBack={() => setView({ name: "setup" })} />}
      {view.name === "practice" && <Practice exam={view.exam} ctx={ctx} onDone={done} />}
      {view.name === "exam" && <Exam exam={view.exam} ctx={ctx} onDone={done} />}
    </>
  );
}
