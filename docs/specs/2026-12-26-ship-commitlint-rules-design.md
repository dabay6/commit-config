# Ship the commitlint rules the config turns on

**Status:** draft.

**Work item:** `2026-12-25-require-commitlint-21-3`, the owner's record of this work in yakshaver, the owner's work
tracker. It holds the brainstorm, this spec's approval and the validation. Its title names the fix first planned,
requiring commitlint 21.3.0, which this spec replaces (see Alternatives considered). No issue.

**Amends:** [`docs/specs/2026-12-18-shared-commit-config-design.md`](2026-12-18-shared-commit-config-design.md)
(**the 1.0 spec**): its REL-2a, the policy for updating a pinned dependency, which REL-40 here extends to
`@commitlint/rules`. The rest of it stands: PKG-4 already says that what the package's code imports is a dependency
pinned to an exact version, and RULE-3 that the package's rules sit in one plugin object.

"The session" is the AI coding session that wrote this spec with the owner. "Session's call" marks a choice it made;
"(owner)" marks one the owner made. "The idea review" is the read three fresh reviewers gave the idea before this spec
was written.

## Intent

A repository that installs `@dabay6/commit-config` 1.2.2 while its lockfile holds commitlint 21.2.x cannot commit at
all. Every message, good or bad, ends in a crash:

```text
RangeError: Found rules without implementation: header-breaking-change.
```

It was found while moving eslint-config onto the package. Three more of the owner's repositories are about to move
(yakshaver, yakshaver-pack and biome-config), so it is fixed first.

Why it happens. In commitlint, a rule's setting and its code live in different packages:

- `@commitlint/config-conventional` turns rules on, by name. This package pins it, at 21.3.0, and extends it.
- `@commitlint/rules` holds the code of commitlint's built-in rules. It comes with the commitlint that each repository
  installs (`@commitlint/cli` brings `@commitlint/lint`, which brings `@commitlint/rules`), at whatever version the
  repository's lockfile holds.

config-conventional 21.3.0 turns on `header-breaking-change`, a rule new in 21.3.0. The package allows any
`@commitlint/cli` from 21.2.0 up to 22 (its peer range, `>=21.2.0 <22`), and `@commitlint/rules` 21.2.x has no code for
that rule, so commitlint stops before it checks anything. The next config-conventional that turns on a new rule would
break repositories the same way.

What the session measured, with the published 1.2.2:

- With cli, lint and rules all at 21.2.0, or all at 21.2.4, a good and a bad message both end in the `RangeError`.
- A fresh install of cli 21.2.0 alone works, because npm brings in lint and rules 21.3.0 with it. The package's
  tests install the newest commitlint, so they never saw the crash; a test that only installed the oldest cli would
  not have seen it either.
- With `@commitlint/rules` 21.3.0 placed by hand inside the installed package and added to its plugin object, the same
  21.2.0 and 21.2.4 installs pass good messages and refuse a bad one with `[type-enum]`. This was not yet tried as a
  real dependency; TEST-41 does.

A commitlint plugin is an object of rules that a config carries. commitlint adds a plugin's rules to its built-in ones
before it looks for missing code, and a plugin's rule wins over a built-in one of the same name. That is what makes the
fix possible.

## Goals, non-goals and anti-goals

**Goals:**

- Every commitlint the peer range allows checks messages, whatever versions of commitlint's own packages the
  repository's lockfile holds.
- A repository does nothing but update the package: no install is refused and no other version has to move.
- An update that turns on a rule whose code the package lacks fails this repository's tests, before a release.

**Non-goals:**

- Changing which messages pass. The rules, their limits, the British list, the hooks and the CI check stay as they are.
- Changing the peer range, or the README's Install section and its command.
- Moving yakshaver, yakshaver-pack or biome-config onto the package. Each has its own work item.
- Moving the `1.2.0` in the README's .NET example (session's call): it sits beside `@commitlint/cli` 21.3.0, which works.

**Anti-goals,** failures even if it technically works:

- A repository that must install, pin or override a commitlint package itself to get a working check.
- A test that passes only because npm brought in newer commitlint packages than the ones it means to test.

## Requirements

### The package

- **PKG-40** `@commitlint/rules` is a dependency of the package, pinned to an exact version, 21.3.0, the version
  config-conventional is pinned to (owner). The two numbers need not stay equal, since commitlint does not release every
  package at every version; what must hold is TEST-40.
- **PKG-41** The config's one plugin object in `index.mjs` holds every rule `@commitlint/rules` exports, beside the
  spell-check rules and the body-line rule (owner). The package's own rules win if a name is ever in both (session's
  call).

### Tests

- **TEST-40** A test checks that every rule named in config-conventional's settings or in the package's own has code in
  the package's plugin object, and names each rule that has none. Rules that are turned off count too, since commitlint
  also stops on those. The test installs nothing, so it fails in the Dependabot pull request that brings a mismatch.
- **TEST-41** A test runs the packed package in a scratch repository, set up as the other tests set one up, but whose
  commitlint is the whole set of packages as it stood at the lowest version the peer range allows, 21.2.0 today. It
  checks that:
  - the repository's `@commitlint/cli` is at the peer range's lowest version, read from `package.json`, and its `lint`,
    `load`, `parse` and `rules` are the ones of that time, so the test cannot pass on newer ones;
  - a good message passes, and so does one with a `!`, such as `feat!: drop the old reader`;
  - a message with an unknown type is refused with `[type-enum]`;
  - a message starting `BREAKING CHANGE:` is refused with `[header-breaking-change]`, which shows the shipped rule runs.

### Releases

- **REL-40** An update of `@commitlint/rules` follows the 1.0 spec's REL-2a as config-conventional does (session's
  call): one that tightens a rule the package keeps is major, one that loosens it minor, any other a patch. The README's
  "Versions and releases" section names it beside `@commitlint/config-conventional`. Dependabot already moves both in
  one pull request, through the `@commitlint/*` group in `.github/dependabot.yml`.
- **REL-41** This change is released as a patch, from a `fix` commit (session's call): it refuses no message that passed
  before. 21.3.0 is the newest commitlint (checked 2026-12-26), so no repository runs newer rules than the
  package ships.

### The live check

- **LIVE-40** The live check, the steps a person follows to see the change working, runs in a scratch folder with its
  own home folder, and needs Node, git and network access to npm. It makes a repository with the README's setup and
  husky hook, and with commitlint's packages as they stood at 21.2.0, as in TEST-41. With 1.2.2 installed, committing
  `fix: add the missing check` fails with the `RangeError`. With this branch's packed package installed in its place,
  and the repository's own commitlint unchanged, the same commit succeeds and `nope: add the missing check` is refused
  with `[type-enum]`.

## Alternatives considered

- **Raising the peer range to `>=21.3.0 <22`,** the fix first planned. Replaced (owner). npm would refuse the install
  wherever an older commitlint is pinned exactly, and its error suggests flags (`--force`, `--legacy-peer-deps`) that
  lead back to the crash. It would also fix only this rule: the range would have to rise again for the next one.
- **Demanding exactly one commitlint version.** Rejected (owner): every commitlint update in every repository would wait
  for a release of this package.
- **Turning `header-breaking-change` off in the package's config.** Not possible: commitlint stops on a rule with no
  code even when it is off.
- **Shipping only the code of the rules the config turns on.** Rejected (session's call): the names can be read from
  the settings in code, and a rule a repository turns on itself would then keep its own commitlint's code. But that is
  more code for a case the README tells repositories not to create: their config extends the package and adds nothing.
- **Leaving `header-breaking-change` out of the settings the package passes on,** or going back to
  config-conventional 21.2.x, which lacks it. Smaller, and no message would get through that is refused today: a header
  starting `BREAKING CHANGE:` has no type, so `[type-empty]` refuses it too, and only the clearer wording would be lost.
  Rejected (session's call) because it settles this one rule by hand and leaves the cause: each later rule
  config-conventional turns on would need the same decision, and could never be used while the peer range allows a
  commitlint without it. Shipping the code settles all of them at once, at the cost of the first risk below.

## Risks

- **The package's copy of the built-in rules replaces the repository's own.** A fix in a newer `@commitlint/rules`
  reaches repositories only with a release of this package. Accepted (owner). Dependabot opens the update here, but its
  commits release nothing by themselves: as the 1.0 spec's REL-2a says, a `fix(deps):` or `feat(deps):` commit after it
  does.
- **A newer commitlint runs the package's older rules,** in a repository that updates `@commitlint/cli` first. No test
  covers that mix ahead of time. Accepted (session's call): the peer range keeps it within major 21, and the same
  Dependabot group updates commitlint here, where the tests then run both at the new version.
- **A shipped rule meets an older commitlint.** The rules run on the message as the repository's commitlint parsed it.
  If a later rule needs something an older one does not provide, it could misjudge messages. TEST-41 runs the shipped rules
  on the lowest commitlint allowed, its parser included; if it fails after an update, that is when the peer
  range has to rise.
- **The two pins drift apart.** Dependabot moves them together, and TEST-40 fails if the config names a rule the shipped
  code lacks.
- **TEST-41 stops testing the lowest version,** because npm brings in newer packages. It checks the installed versions
  first.
- **Security and data loss:** none new. `@commitlint/rules` is already installed in every repository that uses the
  package, from the same publisher; this adds a second copy only where the versions differ.

## Left to the builder

- How TEST-41 gets the old commitlint. The session reproduced the crash in two steps: `npm install` of
  `@commitlint/cli` 21.2.0 with npm's `--before=2026-07-01`, which takes only versions published by that date (21.2.1
  came on 2026-07-08), then a plain install of the package, which left the repository's `lint`, `load`, `parse` and
  `rules` at 21.2.0. Naming exact versions of those packages in one install is simpler but not enough: others, such as
  `@commitlint/resolve-extends`, which merges the config, would come in at the newest. The date moves when the peer range's lowest version does; the test's version check says so.
- Whether `makeConsumer` in `test/helpers.mjs` takes a parameter for that, and which test files the two tests go in.
- The README's wording, within REL-40.
- The comment on the plugin object in `index.mjs`.
