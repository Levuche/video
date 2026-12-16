# Branch rules

The same rules as Levuche/kit, as files GitHub can import
(Settings, Rules, Rulesets, New ruleset, Import a ruleset):

- `protect-main.json`: no direct pushes, force pushes or deletion of `main`;
  changes come by pull request (merge commit), and the checks `Branch rules`,
  `Check and test` and `dependency-review` must pass. Organization admins can
  bypass only through a pull request.
- `protect-dev.json`: the same for `dev`, plus one approving review, signed
  commits and squash merges.

Work branches go into `dev`, and only `dev` goes into `main` (the `Branch
rules` check in `.github/workflows/ci.yml` enforces it). Only people with
write access to the repository can push branches at all.
