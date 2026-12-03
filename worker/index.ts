/// <reference types="@cloudflare/workers-types" />
import { createRemoteJWKSet, jwtVerify } from "jose";
import { isCorrect, type Question } from "../src/lib/quiz";

type Env = {
  DB: D1Database;
  ASSETS: Fetcher;
  TEAM_DOMAIN: string;
  POLICY_AUD: string;
  DEV_EMAIL?: string;
};

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

// Per-user data and grading results: never stored by the browser or any cache in between.
const noStore = { headers: { "Cache-Control": "private, no-store" } };

// The page itself is gated by Cloudflare Access at the edge; the API re-checks the Access JWT so nothing can bypass it.
// Returns the user's email, or the reason access was refused.
async function userEmail(request: Request, env: Env): Promise<{ email: string } | { error: string }> {
  // DEV_EMAIL comes only from .dev.vars, and only localhost may use it.
  if (env.DEV_EMAIL && new URL(request.url).hostname === "localhost") return { email: env.DEV_EMAIL };
  if (!env.TEAM_DOMAIN || !env.POLICY_AUD) return { error: "TEAM_DOMAIN or POLICY_AUD is not set" };
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) return { error: "missing Cf-Access-Jwt-Assertion header" };
  // Tolerate a trailing slash or stray whitespace in the dashboard value; the token's issuer is the bare origin.
  let team: string;
  try {
    team = new URL(env.TEAM_DOMAIN.trim()).origin;
  } catch {
    return { error: "TEAM_DOMAIN is not a URL like https://<team>.cloudflareaccess.com" };
  }
  const certs = `${team}/cdn-cgi/access/certs`;
  jwks ??= createRemoteJWKSet(new URL(certs));
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer: team, audience: env.POLICY_AUD.trim() });
    return typeof payload.email === "string" ? { email: payload.email } : { error: "token has no email claim" };
  } catch (e) {
    return { error: `invalid token (keys from ${certs}): ${e instanceof Error ? e.message : String(e)}` };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // Build-time data files are only served through the authenticated API below.
    if (url.pathname.startsWith("/data/")) return new Response("Not found", { status: 404 });
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);

    const user = await userEmail(request, env);
    if ("error" in user) {
      console.warn("forbidden:", user.error);
      return new Response(`Forbidden: ${user.error}`, { status: 403 });
    }
    const { email } = user;

    // Questions without answers or explanations, read from the build output through the assets binding
    // (which skips the /data/* block above), so it costs no D1 reads.
    if (request.method === "GET" && url.pathname === "/api/questions") {
      // Pass the browser's If-None-Match on, so an unchanged file comes back as an empty 304.
      const headers = new Headers();
      const etag = request.headers.get("If-None-Match");
      if (etag) headers.set("If-None-Match", etag);
      const asset = await env.ASSETS.fetch(new Request(new URL("/data/questions.json", url), { headers }));
      const res = new Response(asset.body, asset);
      // Same for everyone but only for signed-in users: the browser may keep it, shared caches may not.
      res.headers.set("Cache-Control", "private, no-cache");
      return res;
    }

    if (request.method === "GET" && url.pathname === "/api/me") {
      const { results } = await env.DB.prepare(
        "SELECT question_id, attempts, corrects, last_correct, last_at, streak, bookmarked FROM progress WHERE email = ?",
      )
        .bind(email)
        .all<Record<string, number>>();
      return Response.json({
        email,
        // Bookmark-only rows (attempts = 0) are not answers.
        progress: results
          .filter((p) => p.attempts > 0)
          .map((p) => [p.question_id, p.attempts, p.corrects, p.last_correct, p.last_at, p.streak]),
        bookmarks: results.filter((p) => p.bookmarked).map((p) => p.question_id),
      }, noStore);
    }

    const bookmark = url.pathname.match(/^\/api\/bookmarks\/(\d+)$/);
    if (bookmark && request.method === "PUT") {
      // Only real questions can be bookmarked; repeating the call writes nothing.
      await env.DB.prepare(
        `INSERT INTO progress (email, question_id, attempts, corrects, last_correct, last_at, streak, bookmarked)
         SELECT ?, id, 0, 0, 0, 0, 0, 1 FROM questions WHERE id = ?
         ON CONFLICT (email, question_id) DO UPDATE SET bookmarked = 1 WHERE bookmarked = 0`,
      )
        .bind(email, Number(bookmark[1]))
        .run();
      return new Response(null, { status: 204 });
    }
    if (bookmark && request.method === "DELETE") {
      // A row that only held the bookmark goes away; an answered one just loses the flag.
      const id = Number(bookmark[1]);
      await env.DB.batch([
        env.DB.prepare("DELETE FROM progress WHERE email = ? AND question_id = ? AND attempts = 0").bind(email, id),
        env.DB.prepare("UPDATE progress SET bookmarked = 0 WHERE email = ? AND question_id = ? AND bookmarked = 1").bind(email, id),
      ]);
      return new Response(null, { status: 204 });
    }

    if (request.method === "POST" && url.pathname === "/api/answers") {
      const body = (await request.json().catch(() => null)) as {
        question_id?: unknown;
        selected?: unknown;
        attempt_id?: unknown;
      } | null;
      const id = body?.question_id;
      const selected = body?.selected;
      const attempt = body?.attempt_id;
      if (
        !Number.isInteger(id) ||
        !Array.isArray(selected) ||
        !selected.every(Number.isInteger) ||
        !Number.isInteger(attempt) ||
        (attempt as number) < 0 ||
        (attempt as number) > 0x7fffffff
      ) {
        return new Response("Bad request", { status: 400 });
      }
      const row = await env.DB.prepare("SELECT data FROM questions WHERE id = ?").bind(id).first<{ data: string }>();
      if (!row) return new Response("Not found", { status: 404 });
      const q = JSON.parse(row.data) as Question;
      const correct = isCorrect(q, [...new Set(selected as number[])]) ? 1 : 0;
      // One row per user and question. A retry carrying the same attempt_id matches last_attempt and is skipped.
      await env.DB.prepare(
        `INSERT INTO progress (email, question_id, attempts, corrects, last_correct, last_at, streak, last_attempt)
         VALUES (?1, ?2, 1, ?3, ?3, ?4, ?3, ?5)
         ON CONFLICT (email, question_id) DO UPDATE SET
           attempts = attempts + 1,
           corrects = corrects + excluded.corrects,
           last_correct = excluded.last_correct,
           last_at = excluded.last_at,
           streak = CASE WHEN excluded.last_correct = 1 THEN streak + 1 ELSE 0 END,
           last_attempt = excluded.last_attempt
         WHERE progress.last_attempt IS NOT excluded.last_attempt`,
      )
        .bind(email, id, correct, Date.now(), attempt)
        .run();
      return Response.json({
        correct: correct === 1,
        correct_answers: q.correct_answers,
        explanation: q.explanation,
        explanation_ja: q.ja?.explanation,
        sources: q.sources ?? [],
      }, noStore);
    }

    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
