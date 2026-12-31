# Contributing

One contributor identity, one branch (`main`), and every claim backed by a
command that was actually run.

## Before a pull request

```bash
python3 -m unittest discover -s tests -t tests
python palette/contract.py --root .
npm --prefix web run test
```

- Keep the README pair (`README.md` / `README.fa.md`) in sync: same sections,
  same shell blocks, version and test count read from the tree.
- Bump `VERSION` and every version surface together when behaviour changes,
  and add a `CHANGELOG.md` entry in the same change.
- Never commit secrets, session cookies or personal data. The secret scan,
  CodeQL and Dependabot gates must stay green.
