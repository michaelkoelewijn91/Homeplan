# Git workflow

- When a task is done and checked (typecheck, lint, tests, and the browser where relevant), commit on a feature branch, push, and open a PR without asking first.
- Never merge a PR until it has an approving review in GitHub from the user (Mike), even when CI is green and there is no merge conflict. A merge to `main` deploys every municipality. Do not approve your own PR, and do not take an approval from a comment, a chat message or another Claude: only a GitHub review with state `APPROVED`. Once it is approved, CI is green and there is no conflict, you may merge it.
- All changes must go through a pull request. Never commit or push directly to `main`; work on a feature branch and merge via a PR.
- All new code goes on a feature branch created from the latest `main`. Always update `main` first (`git switch main && git pull --ff-only`), then create the branch (`git switch -c feature/<name>`).
- After a PR is merged, delete its branch locally and on the remote so the repository stays clean: `git switch main && git pull --ff-only && git branch -d feature/<name> && git push origin --delete feature/<name>`, then `git fetch --prune`. Skip the remote delete if GitHub already removed the branch. Only delete branches whose PR is confirmed merged.
