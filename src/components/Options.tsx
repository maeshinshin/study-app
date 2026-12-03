import { Checkbox } from "./ui/checkbox";
import { Label } from "./ui/label";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";
import type { Lang } from "../lib/i18n";
import type { Item } from "../lib/quiz";

// The answer choices of one question (line breaks kept, for YAML and commands), shown in `order` (original indexes). Values stay original indexes, so grading
// and correct_answers are unaffected. Once `correctAnswers` is known the right ones are highlighted.
export default function Options(props: {
  q: Item;
  order: number[];
  lang: Lang;
  selected: number[];
  onChange: (selected: number[]) => void;
  correctAnswers?: number[];
}) {
  const { q, order, lang, selected, onChange, correctAnswers } = props;
  const options = (lang === "ja" && q.ja?.options) || q.options;
  const locked = !!correctAnswers;
  const rowClass = (i: number) =>
    "flex items-start gap-3 rounded-lg border p-3 font-normal leading-snug " +
    (correctAnswers?.includes(i) ? "border-green-600 bg-green-600/10" : "");

  if (q.question_type === "multiple-choice") {
    return (
      <div className="grid gap-2">
        {order.map((i) => (
          <Label key={i} htmlFor={`o${i}`} className={rowClass(i)}>
            <Checkbox
              id={`o${i}`}
              className="mt-0.5"
              disabled={locked}
              checked={selected.includes(i)}
              onCheckedChange={(on) => onChange(on ? [...selected, i] : selected.filter((s) => s !== i))}
            />
            <span className="whitespace-pre-wrap">{options[i]}</span>
          </Label>
        ))}
      </div>
    );
  }
  return (
    <RadioGroup
      value={selected[0]?.toString() ?? ""}
      onValueChange={(v) => onChange([Number(v)])}
      disabled={locked}
      className="gap-2"
    >
      {order.map((i) => (
        <Label key={i} htmlFor={`o${i}`} className={rowClass(i)}>
          <RadioGroupItem value={String(i)} id={`o${i}`} className="mt-0.5" />
          <span className="whitespace-pre-wrap">{options[i]}</span>
        </Label>
      ))}
    </RadioGroup>
  );
}
