Use public Testnet data only. Recordings can include unrelated transactions. Keep pins separate from archives and do not upload reports containing private records.

# Security policy

Page42 is a local regression tool for one public Stellar Testnet capture. It has no signing or custody role. Use the current reviewed source checkout. This project makes no maintenance commitment for earlier snapshots.

## Report a concern privately

If the repository offers **Security → Report a vulnerability**, use that private form. Otherwise use an established private channel with a project maintainer. If neither is available, request a private reporting channel in a public issue without describing the vulnerability. No dedicated security inbox or response deadline is advertised here.

Include the affected revision, runtime and operating system, the entry point, expected behavior, observed behavior and impact. Provide a minimal reproduction with synthetic data or public fixture keys. Remove credentials, customer details, private paths, real transaction exports, network captures and unredacted reports. Keep sensitive details private while the issue is assessed.

Examples worth reporting include an altered reference receiving a passing result, a payment discrepancy silently accepted, unexpected transmission of candidate data, unsafe report creation or disclosure of a secret in an error message.

## Trust boundaries

- **Checkout and build.** Review code, dependencies, workflow changes and pinned digests together. A compromised checkout can replace both evidence and checks. Verify a suspected change from a separate trusted copy using the [replay procedure](docs/METHODOLOGY.md).
- **Inputs.** Use the text importer for untrusted file contents. Keep files small and sanitized. TypeScript types do not validate runtime objects. Treat callbacks, JavaScript objects with executable behavior and third-party processors as code running with your privileges.
- **Browser.** A worker separates computation from rendering. It does not sandbox the site operator or prevent network access. Use trusted static assets and follow the [privacy checks](docs/PRIVACY.md).
- **Reports.** Verbose output, inspection results and JSON artifacts may expose transaction information. Keep the supplied workflow restricted to public fixtures. Review the destination before saving or sharing any report.
- **Decision boundary.** Treat exceptions, unreadable files and every non-passing verification result as a blocked check. A successful replay alone cannot authorize payments, settlement or production release.

## If exposure is suspected

Stop using the affected build and stop distributing its outputs. Restrict access to exposed logs or artifacts. Follow your incident response process for any credentials that may have been exposed. Preserve only the minimum sanitized evidence needed to investigate. Never send a private key to a maintainer.
