# Adhithya

A minimal Astro site with a CV and GitHub activity calendar.

## Local development

Use Node 26.13.1 and pnpm 11.1.3. Run `pnpm install --frozen-lockfile` and `pnpm dev`. For the static preview, run `pnpm review`. Stop it with `pnpm exec astro preview stop`.

Run `pnpm lint`, `pnpm check` and `pnpm test` to verify the site. Production files go to `dist/`.

## Activity

The calendar adds public daily counts from the signed-out profiles of `adhithyasash1` and `sashiadhithya`. Overlapping activity may be counted twice. The counts can include anonymized contributions. No account credentials or private repository details are used.

Builds refresh stale counts. Run `pnpm refresh` to update them manually. If GitHub is unavailable or the counts fail validation, the build warns and uses the dated snapshot in `src/github.json`.

GitHub Actions rebuilds and deploys the site after pushes to main, on manual dispatch and daily at 02:17 UTC.

## Content

The downloadable PDF in `public/` includes an email address and omits the phone number. Keep private originals outside the public repository.

Write posts as Markdown or MDX in `src/writing/`. Entries default to drafts. A published post needs a title, description, date, at least one tag, a type of Article, Note or Essay and `draft: false`. A draft flag cannot hide source files in a public repository.
