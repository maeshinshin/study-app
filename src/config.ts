// What each exam repo describes in its exam.ts (default export). Everything else is shared.
export type ExamConfig = {
  title: { en: string; ja: string };
  // The timed exam: number of questions, minutes and pass mark in percent.
  questions: number;
  minutes: number;
  passPercent: number;
  // Domain name (as used in questions/*.yaml) -> weight in percent; the timed exam picks questions by these.
  weights: Record<string, number>;
  // Japanese domain names; a domain without one is shown in English.
  domainsJa: Record<string, string>;
};
