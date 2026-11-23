# Git workflow

- Never commit or push code automatically. Every change must go through manual verification by the user first.
- Only run `git commit` or `git push` when the user explicitly asks for it, after they have reviewed the changes. Approval for one commit or push does not carry over to later ones.
- All changes must go through a pull request. Never commit or push directly to `main`; work on a feature branch and merge via a PR.
- All new code goes on a feature branch created from the latest `main`. Always update `main` first (`git switch main && git pull --ff-only`), then create the branch (`git switch -c feature/<name>`).
