# Git workflow

- When a task is done and checked (typecheck, lint, tests, and the browser where relevant), commit on a feature branch, push, and open a PR without asking first.
- Merge the PR yourself as soon as its CI checks are green and it has no merge conflict. Do not wait for a review, unless the user asks to look at it first.
- All changes must go through a pull request. Never commit or push directly to `main`; work on a feature branch and merge via a PR.
- All new code goes on a feature branch created from the latest `main`. Always update `main` first (`git switch main && git pull --ff-only`), then create the branch (`git switch -c feature/<name>`).
- After a PR is merged, delete its branch locally and on the remote so the repository stays clean: `git switch main && git pull --ff-only && git branch -d feature/<name> && git push origin --delete feature/<name>`, then `git fetch --prune`. Skip the remote delete if GitHub already removed the branch. Only delete branches whose PR is confirmed merged.
