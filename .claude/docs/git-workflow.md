# Git workflow

- When a task is done and checked (typecheck, lint, tests, and the browser where relevant), commit on a feature branch, push, and open a PR without asking first.
- Never merge a PR yourself, even when CI is green. Leave it open for the user and merge only when the user explicitly says to merge that PR. Merging the Changesets PR "Version packages" tags a release that the user then deploys to every municipality by hand (see [Deploy](deploy.md)). Approval to merge one PR does not carry over to others.
- All changes must go through a pull request. Never commit or push directly to `main`; work on a feature branch and open a PR.
- All new code goes on a feature branch created from the latest `main`. Always update `main` first (`git switch main && git pull --ff-only`), then create the branch (`git switch -c feature/<name>`).
- After a PR is merged, delete its branch locally and on the remote so the repository stays clean: `git switch main && git pull --ff-only && git branch -d feature/<name> && git push origin --delete feature/<name>`, then `git fetch --prune`. Skip the remote delete if GitHub already removed the branch. Only delete branches whose PR is confirmed merged.
- Every PR that changes an app or package gets a changeset: `pnpm changeset` at the repo root (non-interactive: write `.changeset/<name>.md` with frontmatter `"<package>": patch|minor|major` and one changelog line). Docs- or CI-only PRs need none. Never run `pnpm changeset version` or `pnpm changeset tag` by hand; `.github/workflows/release.yml` does that (see [Deploy](deploy.md)).
