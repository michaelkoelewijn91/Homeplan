# Changesets

Elke PR met een wijziging die een release moet worden krijgt een changeset: `pnpm changeset`, kies de apps/packages en patch/minor/major, schrijf één zin voor de changelog. Commit het `.md`-bestand dat in deze map komt.

Na de merge op `main` houdt de workflow [Release](../.github/workflows/release.yml) een PR "Version packages" bij met de nieuwe versies en `CHANGELOG.md`'s. Merge je die PR, dan komen er tags als `homeplan@1.2.0` en `ecoscope@1.0.3`. Deployen blijft met de hand op zo'n tag, zie [Deploy](../.claude/docs/deploy.md).

Docs: https://github.com/changesets/changesets
