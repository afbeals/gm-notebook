# GM Notebook

Use Node.js 24 and the committed npm lockfile. Run `npm test` and `npm run typecheck` before packaging. Follow the platform smoke checks in README.md.

Verify first launch with a disposable user data directory. After testing an updated package, reopen it with the normal user data directory to preserve existing campaigns.

Store development campaign backups in fixtures. Keep personal campaigns, credentials, and build outputs out of the repository.
