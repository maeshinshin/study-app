import type { ExamConfig } from "study-app";

export default {
  title: { en: "Example Mock Exam", ja: "サンプル模擬試験" },
  questions: 2,
  minutes: 5,
  passPercent: 50,
  weights: { "Kubernetes Basics": 100 },
  domainsJa: { "Kubernetes Basics": "Kubernetes の基本" },
} satisfies ExamConfig;
