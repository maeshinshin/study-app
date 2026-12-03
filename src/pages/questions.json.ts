import { loadQuestions, toItem } from "../lib/load-questions.js";

// Prerendered to dist/data/questions.json; the Worker serves it only through the authenticated /api/questions.
export function GET() {
  return Response.json(loadQuestions().map(toItem));
}
