# study-app

A multiple-choice study app for exam practice.
Astro + Preact + [preactcn](https://preactcn.maesh.dev/) UI, deployed as a Cloudflare Worker with D1 and
Cloudflare Access login. Practice and timed exam modes, bookmarks, stats, spaced review, English and Japanese.

An exam repo only holds what differs:

```
exam.ts          title, timed exam settings, domain weights, Japanese domain names (see src/config.ts)
questions/*.yaml the questions (see example/questions); raising a question's `revision` resets everyone's stats on it
public/favicon.svg the tab icon
astro.config.mjs export default defineConfig({ integrations: [studyApp()] })
wrangler.jsonc   main: node_modules/study-app/worker/index.ts, migrations_dir: node_modules/study-app/migrations
```

`example/` is a complete exam repo; CI builds it.

package.json of an exam repo:

```json
"scripts": {
  "dev": "astro dev",
  "build": "astro build && study-app-seed",
  "deploy": "(wrangler d1 info DB > /dev/null 2>&1 || wrangler d1 create <db-name> --update-config=false) && wrangler d1 migrations apply DB --remote && wrangler d1 execute DB --remote --file=seed.sql && wrangler deploy"
},
"dependencies": {
  "@astrojs/preact": "^6.1.6",
  "astro": "^7.4.13",
  "study-app": "github:maeshinshin/study-app#<commit>",
  "preact": "^11.2.0",
  "wrangler": "^4.169.1"
}
```

Astro loads the Preact renderer from the exam repo, so `@astrojs/preact` and `preact` are peer dependencies.

The Worker needs `TEAM_DOMAIN` (`https://<team>.cloudflareaccess.com`) and `POLICY_AUD` (the Access application's
AUD tag) as runtime variables or secrets.

UI components come from the preactcn registry. This package lives in `node_modules` of each exam repo, so its own
imports are relative; when adding a component with `shadcn add`, rewrite its `@/` imports to relative paths.
