# A longer British-to-American list

**Status:** draft.

**Work item:** `2026-12-18-british-list-armour-mould`, the owner's record of this work in yakshaver, the owner's work
tracker. It holds the brainstorm, this spec's approval and the validation. No issue.

**Amends:** [`docs/specs/2026-12-18-shared-commit-config-design.md`](2026-12-18-shared-commit-config-design.md) (**the
package spec**): SPELL-2 and DOC-3, which say a word added to a repository's own word list passes (not true of a word on
the British list), and SPELL-3, which gives the list's first 55 entries. Everything else there stands.

It uses the package spec's terms: "the live check" is the steps a person follows to see the change working, and
"release-please" is the tool that opens the release pull request from the commit history. "The plan" is the
implementation plan written after this spec is approved and before any code; the owner approves it too.

"The session" is the AI coding session that wrote this spec with the owner. "Session's call" marks a choice it made, not
the owner.

## Intent

This package exists because the owner was tired of British spellings, `colour` most of all, getting into code and docs.
It refuses them through **the British list**: the `flagWords` array in `cspell-base.json`, whose entries look like
`colour->color`. cspell, the spell checker the package uses, refuses the word on the left and suggests the one on the
right. The list is used in two places: on every commit message (`spell.mjs`), and on a repository's files when that
repository runs cspell with the package's settings.

Version 1.0.0 has 55 entries, and three things are wrong:

- **Many British spellings pass.** `armour` and `mould`, the two words that started this item, are not on the list, and
  cspell's English dictionary accepts them. An entry matches one exact form, so even the families already listed have
  gaps: `enrol` is refused but `enrolment` passes, `centre` is refused but `centring` passes.
- **A refused commit message does not name the American spelling.** It prints `Spelling error found in subject: colour`,
  though the README promises the American word. `spell.mjs` keeps only the refused word and drops cspell's suggestion.
- **The README's way out of a wrong refusal does not work.** It says to add the word to the repository's word list, but
  in cspell a flagged word stays refused there. Only `ignoreWords` lifts it.

A longer list makes the last two matter more, so the owner wants all three in one release, 1.1.0.

## Goals, non-goals and anti-goals

**Goals:**

- Refuse the everyday British spellings that pass today, `armour` and `mould` among them.
- Tell the person whose message is refused for a word on the list which American word to write.
- Give a repository a documented way to allow a listed word, one that works.

**Non-goals:**

- **The obscure words.** The 309 forms rarer than the everyday words, above level 50 in the word data that [The
  words](#the-words) describes, stay off the list: 252 that only the British write and 57 that Americans sometimes write
  too. They can come in a later minor release.
- **Suggestions for British spellings cspell already refuses.** cspell does not know `organise`, `behaviour` or
  `defence`, so each is refused today as an unknown word, with no American spelling named. It stays that way (session's
  call): there are about 12,900 such forms, and none of them gets through.
- **Fixing the owner's other repositories.** bricklog and yakshaver are two that have yet to move onto this package,
  each in a work item of its own. bricklog's `colour` is cleaned up when bricklog moves onto the package. yakshaver has
  907 uses of `enrolment`, some of them a stored data value and names of types and modules, so changing them is a
  compatibility change for yakshaver's own move. That move can allow the word instead (DOC-11).
- **Taking any of the 55 entries off,** or changing one.

**Anti-goals,** failures even if it technically works:

- A correct American word blocks a commit. A missed British spelling does little harm; a wrong refusal stops every
  repository that uses the package. When in doubt, a word stays off the list.

## Requirements

### The words

The candidates come from **VarCon**, the spelling-variant data behind the Aspell dictionaries (`varcon.txt` in
[en-wl/wordlist](https://github.com/en-wl/wordlist), version 2020.12.07). VarCon tags each spelling of a word by
country, and gives each word a **level** for how common it is: 35 and below is very common, 70 and below is in an
ordinary dictionary, and higher is rarer. In its tags, `A` is the preferred American spelling, `A.` an equally good
American one, and `Av` or `AV` an American variant.

Measured on 2026-12-18 with cspell-lib 10.7.0 and its `@cspell/dict-en_us` 4.4.46, at level 50 or below and passing
version 1.0.0:

| Group | Forms | What VarCon says |
|---|---|---|
| British only | 444 | not American at all: `armour`, `mould`, `kerb`, `enrolment` |
| British, and an American variant | 257 | Americans sometimes write it too: `ageing`, `smoulder`, `oversized` |
| British, and a normal American spelling of some meaning | 64 | tagged `A` or `A.`: `analogue` |

A form counts as British when VarCon tags it `B`, `Bv`, `BV`, `Z` or `Zv` (British with `-ise` or `-ize`, preferred or
variant), does not tag it `A` on the same line, and gives a different spelling tagged `A` on that line. Only forms made
wholly of the letters a to z count, which leaves out possessives. The 701 candidates are saved in `candidates.json`,
with the script that made it (see [Left to the builder](#left-to-the-builder)).

- **LIST-1** The candidates are the first two groups, 701 forms. The third group stays off the list.
- **LIST-2** Each candidate is judged by one rule: refuse it when Americans normally spell the word another way, even if
  an American dictionary also lists the form; leave it off when it is the normal American spelling of any meaning. Its
  VarCon tag does not settle this. `oversized`, `flyer`, `omelette` and `chaperone` are tagged only as variants, yet
  Americans normally write them that way, so they stay off, as does `reprised`, whose usual meaning has no other
  spelling.
- **LIST-3** A candidate also stays off when it is commonly something other than a British spelling: a proper name
  (`Louvre`, `Macintosh`), a tool, a command, an abbreviation or a code identifier.
- **LIST-4** While the plan is written, and before a candidate goes on the list, it is searched for in the owner's
  repositories, in the files on each one's default branch and in the messages of every commit on that branch, as fetched
  from GitHub. Of the files, only lockfiles and images are skipped. The search ignores case and splits names into their
  words, as cspell does, so `armour` is found in `bodyArmourColor`. All nine are under the `dabay6` owner on GitHub:
  bricklog, brick-design-core, brick-part-data, yakshaver, yakshaver-pack, eslint-config, biome-config, Dabay6.Libraries
  and yak-analyzer. Each word found is read where it is used. One found in a correct use stays off: where an American
  writer would write it the same way, as with a tool's name or an abbreviation. A British spelling used as a stored
  value or a type's name, as `enrolment` is in yakshaver, is not a correct use. The search only clears words those
  repositories use, so it adds to LIST-2 and LIST-3 and replaces neither.
- **LIST-5** `armour` and `mould` go on the list, with their other forms among the candidates, such as `moulded`. The
  other words that prompted this item are candidates like any other, and LIST-2 to LIST-4 decide them: `vapour`,
  `levelled`, `fuelled`, `panelled`, `tunnelling`, `kerb` and `ageing`, found when the item was opened; and `enrolment`,
  `enrols`, `queueing`, `centring`, `honouring`, `tunnelled`, `unlabelled` and `dialling`, found in the owner's
  repositories. When one of them stays off, it is a doubtful word, which the owner decides (REVIEW-3).
- **LIST-6** Each entry is `british->american`, in lower case. The American side is VarCon's preferred American
  spelling, corrected where it is the wrong word for the form's usual meaning. REVIEW-1 and REVIEW-2 check this side
  too. A candidate whose American side the package's own settings refuse stays off.
- **LIST-7** The 55 existing entries stay as they are, and the whole list is in alphabetical order.

### Reviewing the words

Both reviews happen while the plan is written.

- **REVIEW-1** The session judges all 701 candidates and records each as in, out or doubtful. For each one that is in,
  it also checks the American side (LIST-6). Each one that is out or doubtful has a reason.
- **REVIEW-2** A fresh reader, a subagent given the rules (LIST-2 and LIST-3) and the candidates but not the session's
  decisions or reasons, judges them too. The reader also gets each candidate's proposed American side, and says where it
  is wrong. A word the two disagree on, in or out or in its American side, is doubtful.
- **REVIEW-3** The plan shows the decision on every candidate, with the reasons REVIEW-1 asks for, so a later release
  that adds words starts from them. The doubtful words come first, in a section of their own. The owner decides the
  doubtful ones before approving the plan. One the owner leaves undecided stays off.

### The refused message

- **MSG-1** When cspell gives a preferred suggestion for a refused word, the commit message refusal names it after the
  word: `Spelling error found in subject: colour (use color)`. For every entry on the list, that is the American side.
  It keeps the case of the word as written: `Colour (use Color)`. When cspell prefers several, as it does for some
  misspellings, all are named: `abbort (use abort or abbot)`.
- **MSG-2** A refused word with no preferred suggestion is printed alone, as today. cspell's guesses at near spellings
  are not computed or shown (session's call): for `organise` they begin with "organism".

cspell already returns the suggestion with the settings `spell.mjs` uses today, as `suggestionsEx` with `isPreferred`
set, and with the case-matched spelling in `wordAdjustedToMatchCase` when it differs from `word` (run on 2026-12-18), so
no slower check is needed. It also has preferred suggestions of its own for some common misspellings, such as `recieve`,
and MSG-1 shows those too.

### The README and the notices

- **DOC-10** The README says what a refusal names: the American spelling for a word on the British list, and only the
  word itself for any other word cspell has no preferred suggestion for.
- **DOC-11** The README says how to allow a word. A word cspell does not know goes in the repository's word list, as
  today. A word on the British list goes in `ignoreWords` in the repository's `cspell.json`, with an example. That
  allows it in messages and in files, in any case, and for that exact form only, so a plural needs its own entry. Every
  place that now says the word list is enough is corrected, in "Spelling", "Fixing a refused message" and "Versions and
  releases".
- **DOC-12** The README keeps saying that a British spelling is changed to the American one. `ignoreWords` is for a word
  that is right for the repository, such as a tool's name or a stored value that cannot change.
- **DOC-13** The README, which npm always publishes, carries, in a section of its own, VarCon's notices: the copyright
  and permission notices of Kevin Atkinson and Benjamin Titze, and Geoff Kuenning's copyright, conditions and
  disclaimer, as they stand under "Copyright" in VarCon's README, with a line saying the list was selected and changed
  from that data. Their terms ask for this in copies and documentation.

- **DOC-14** The README's .NET example, which pins this package at 1.0.0, pins 1.1.0.

### Tests

- **TEST-10** A test reads every entry of the list and fails on one that is not `british->american` in lower case, on a
  duplicate, on an entry out of order, on a British form that is not refused, and on an American side that the package's
  own settings refuse.
- **TEST-11** A test holds a short set of correct words that must pass, among them `dialogue`, `disc`, `axe`,
  `analogue`, `oversized`, `reprised`, `prev`, `ren` and `mise`, the last three being wrong catches found during the
  brainstorm. It checks that none is on the list, and that each passes a check with the package's settings, as each does
  today.
- **TEST-12** In the tests' scratch repository, where the package is installed from its tarball: a refused message names
  the American spelling, in the case written (MSG-1); a refused word with no preferred suggestion is printed alone
  (MSG-2); and a listed word in `ignoreWords` passes in a message and in a file, while the same word in the word list
  alone is refused in both (DOC-11).
- **TEST-13** A test checks that the packed tarball's README holds the notices (DOC-13).

### The release

- **REL-10** The words ship as a minor release, 1.1.0, as the package spec's REL-2 says for new entries. The commit that
  adds them has a subject that says more British spellings are refused, since release-please makes the release notes
  from it. The README already says what a minor release can refuse.
- **REL-11** 1.1.0 is the first version published through npm trusted publishing. Just before the owner merges the
  release pull request, the owner follows step 5 of `docs/go-public-checklist.md`: add the trusted publisher on npm (the
  setting that lets this repository's release workflow publish with no npm token), allow it to run `npm publish`, then
  set the repository variable `NPM_PUBLISH` to `true`. Both matter: npm drops a new trusted publisher that has not
  published within 2 days, and with the variable unset the workflow skips the publish with no error.
- **REL-12** The live check has two parts. Before the branch is handed over: in a scratch repository with the package
  installed from this branch's tarball, a commit message with `armour` is refused and names `armor`, the corrected
  message commits, and a listed word in `ignoreWords` commits. After the release: npm shows 1.1.0 with provenance (npm's
  record of the workflow that built it), and the same steps pass with the package installed from npm. The work item is
  validated after the second part.
- **REL-13** When 1.1.0 is tagged but not on npm, the recovery depends on why:
  - The publish job failed for a reason outside the repository, such as a wrong setting on npm: correct it and run the
    failed job again from the same workflow run.
  - The cause is in the repository: a run repeated uses the same commit, so merge the fix and release 1.1.1 in its
    place.
  - The job was skipped: the workflow publishes only in the run that made the release, so the owner publishes the tag by
    hand, as step 4 of the checklist does. That version has no provenance, REL-12 does not ask for it then, and the next
    release is the first through trusted publishing.

## Alternatives considered

- **Only `armour` and `mould`.** The smallest change. Rejected by the owner, who asked for as many words as could be
  found; the gaps in families already listed show two words would not be enough.
- **Every VarCon form that passes today,** 1,074 at all levels, with no review. Rejected: they include ordinary American
  words (`reprised`, `oversized`) and words that are not spellings at all (`prev`, `mise`), and each would block
  commits.
- **The whole list up to level 70.** Rejected (session's proposal, accepted by the owner): about 150 more words of the
  British-only group to review, rarely written, and `prev`, `ren` and `mise` all came from there.
- **Only the very common words, level 35 and below,** with the finds from the repositories. Less to review, but the
  owner wants the list as long as is safe. Level 50 is the middle.
- **Trusting VarCon's tags** in place of judging each word. Rejected: the tags put `oversized` and `omelette` beside
  `ageing`.
- **VarCon as a dependency or a build step.** Rejected (session's call): the data seldom changes, and the decisions are
  made by hand, so a generated list would need a second file of exceptions. It gives the first draft once.
- **cspell's British dictionary,** to refuse whatever only it knows. Rejected (session's call): cspell refuses by the
  words it is given, so this still needs a list, with no American spelling to suggest.
- **Listing the common British spellings cspell already refuses,** so that `behaviour` names `behavior`. About 1,765
  forms at level 50 or below, 902 of them at 35 or below, and 1,233 of the 1,765 are the regular `-ise` to `-ize` kind.
  They cannot newly refuse a word, except where a repository has put one in its own word list. Left out of 1.1.0
  (session's call, to be confirmed by the owner before approval): nothing gets through without them, and they would make
  the list about three times longer again. They can come in a later minor release.
- **Turning on cspell's full suggestions in messages,** so `organise` gets one too. Rejected (session's call): it offers
  "organism" and "organist" before "organize".
- **Fixing the two faults in a 1.0.1 first.** Rejected by the owner, who wants them with the words.

## Risks

- **A correct word is on the list and blocks commits.** Handled by the rule (LIST-2, LIST-3), the search (LIST-4), a
  second judgment (REVIEW-2; both judges are AI sessions and can share a mistake), the owner's decision on doubtful
  words (REVIEW-3) and the must-pass test (TEST-11). A word that still slips through can be allowed in the repository at
  once (DOC-11), or the repository can pin 1.0.0.
- **A repository's file check fails when it updates.** Expected, and shown in the update's pull request. Today only
  yak-analyzer uses the package, and one candidate, `unlabelled`, appears once in its files. Entries also match inside
  names such as `backgroundColour`, so a fix may mean renaming code; `ignoreWords` covers what cannot be renamed.
- **cspell's dictionaries change.** They come in by version range, so a British form refused today as unknown could pass
  later, and an American side could come to be refused. TEST-10 catches the second when this repository's dependencies
  move. The first is accepted: the form is added then.
- **cspell stops returning the preferred suggestion.** The refusal would print the word alone. TEST-12 fails when that
  happens.
- **The release is tagged but not published.** REL-11's order prevents it and the second part of REL-12 finds it. REL-13
  is the recovery.
- **The license terms are missed.** A published version is hard to take back, so TEST-13 checks the tarball.

## Left to the builder

- How the candidates are extracted. The session's data and scripts are on the owner's computer, in the repository's git
  folder under `yak-reports/2026-12-18-british-list-armour-mould/data/`; `NOTES.md` there explains them. Elsewhere,
  download `varcon.txt` again.
- How the review's decisions are laid out in the plan.
- The README's exact wording, and the test files the new tests go in. This repository's own lint runs cspell on both, so
  British examples there need a `cspell:ignore` comment, as the present tests have.
- How the commits are split, so long as the one that adds words is a `feat`, which makes the release minor.
