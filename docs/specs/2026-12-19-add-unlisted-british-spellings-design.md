# The British spellings cspell refuses without naming the American one

**Status:** draft.

**Work item:** `2026-12-19-add-unlisted-british-spellings`, the owner's record of this work in yakshaver, the owner's
work tracker. It holds the brainstorm, this spec's approval and the validation. No issue.

**Amends:** [`docs/specs/2026-12-18-british-list-armour-mould-design.md`](2026-12-18-british-list-armour-mould-design.md)
(**the 1.1.0 spec**):

- its second non-goal, "Suggestions for British spellings cspell already refuses", which this work reverses;
- its level-50 cut-off and its rule that only words of the letters a to z count (The words, LIST-1);
- its LIST-6 and TEST-10, which allow no apostrophe in an entry;
- its LIST-4 and REVIEW-1 to REVIEW-3, the search and the two reviews of its 701 candidates, which are done. For the new
  words, WORD-6 takes their place.

Everything else there stands, its LIST-2, LIST-3, MSG-1 and DOC-11 among them.

"The session" is the AI coding session that wrote this spec with the owner. "Session's call" marks a choice it made, not
the owner.

## Intent

This package refuses British spellings in commit messages, and in a repository's files when that repository runs cspell,
the spell checker, with the package's settings. Two things can refuse a British word:

- **The British list,** the `flagWords` array in `cspell-base.json`. Its entries look like `colour->color`. The refusal
  names the American spelling, `colour (use color)`, and a repository's own word list cannot lift it; only `ignoreWords`
  can.
- **cspell's dictionary,** which does not know `behaviour` or `normalise`. The refusal names only the word, and adding
  the word to the repository's word list lifts it.

The second is the problem. A trial of version 1.1.0 over another of the owner's repositories found 69 British words
refused that way, `behaviour` 224 times, mixed in with hundreds of names and technical terms. Someone moving a
repository onto the package adds its unknown words to the word list, and the British ones go in with them, allowed for
good and with nothing to say they were British.

So the British words cspell already refuses go on the list too. The owner wants this now, because that repository is
about to move onto the package.

## Goals, non-goals and anti-goals

**Goals:**

- The British spellings met while moving a repository onto the package are, for the most part, refused with their
  American spelling, and cannot be let through by adding them to the word list.
- The list covers British spellings with an "s" where Americans write a "z" as widely as is useful, whether or not a
  repository of the owner's uses it now (owner: "not the complete list, but the more the better").
- The list covers the common British spellings of other kinds, such as `offence` and `colourful` (owner).
- The list covers the possessives of its own words, such as `colour's`.

**Non-goals:**

- **A complete list.** Words rarer than an ordinary dictionary's stay off. So do about 590 British spellings of other
  kinds above level 50, and the "s" for "z" words whose American spelling is one hardly anybody writes (WORD-5). They
  are refused by name only, as today.
- **A change to how an unlisted unknown word behaves.** It is refused by name only, and the repository adds it to its
  word list or has cspell ignore it, as today.
- **Possessives with a curly apostrophe,** `colour’s`. cspell does not match them to an entry with a straight one. Most
  are still refused as unknown words, without the American spelling. The 20 whose straight form passes in 1.1.0 and
  whose word was already on the list, such as `armour’s` and `grey’s`, pass today and still will. This is a known gap:
  it would take a second entry for each possessive, and a missed British spelling does little harm.
- **Fixing the owner's other repositories.** Each does that when it takes the new version.

**Anti-goals,** failures even if it technically works:

- A correct American word newly blocks a commit. When in doubt, a word stays off the list.
- A refusal names an American spelling that the check then refuses.

## Requirements

### The words

The words come from **VarCon**, the spelling-variant data the 1.1.0 list came from (`varcon.txt` in
[en-wl/wordlist](https://github.com/en-wl/wordlist), version 2020.12.07). Each of its lines gives the spellings of one
word, each with tags for the countries that use it. It also gives each word a **level** for how common it is: 70 and
below is in an ordinary dictionary, and higher is rarer. From its tags, as in the 1.1.0 spec:

- the **American spelling** is the one tagged `A` on the line;
- a **British form** is a different spelling on the same line, tagged `B`, `Bv`, `BV`, `Z` or `Zv` (British with `-ise`
  or `-ize`, preferred or variant) and not tagged `A`;
- a **pair** is a British form and the American spelling of its line.

"The settings accept" a word when a spell check with the package's `cspell-base.json` does not refuse it. A word "passes
today" when the settings of version 1.1.0 accept it, with no word list or programming language's dictionary added. The
counts below were measured on 2026-12-19 with version 1.1.0's settings and cspell-lib 10.7.0, on a draft of the whole
list. The builder's counts may differ by a few; a larger difference means a rule was read differently.

- **WORD-1** Group 1, the "s" for "z" words. A pair goes on the list, possessives aside (WORD-4), when all of these
  hold:
  - its level is 70 or below (session's call, seen by the owner);
  - the British form has an "s" where the American one has a "z", so `organise`, `analyse` and `cosy` all count. Another
    letter may differ too, as in `tranquillise->tranquilize` and `colourise->colorize`;
  - VarCon does not tag the British form `A`, or `A.` (an equally good American spelling), on any line. This keeps off
    `analyses`, `paralyses`, `apprise` and other words that are also correct American;
  - the settings accept the American spelling, with the words WORD-5 adds;
  - WORD-6 does not keep it off.

  VarCon's capitalized words count too, as lower-case entries: cspell matches an entry in any case and keeps the case in
  its suggestion, so `americanise->americanize` refuses `Americanise` and names `Americanize`. The group adds 2,599
  entries.
- **WORD-2** Group 2, words used in programming, in forms that VarCon lacks or has only above level 70 (session's call;
  the owner saw the idea, with some of the words). They were found by building the usual endings ("-ise", "-ises",
  "-ised", "-ising", "-iser", "-isers", "-isation", "-isable") on about 80 stems used in software, and keeping the forms
  that developers write and whose American spelling the settings accept, with the words WORD-5 adds. `anonymise` is
  among them because it passes today. These 85 forms go on the list, each with its "s" turned to "z" in the ending, such
  as `serialiser->serializer`:

  | Word | Forms |
  |---|---|
  | `serialise` | `serialiser`, `serialisers` (the others are in group 1) |
  | `deserialise` | `deserialise`, `deserialises`, `deserialised`, `deserialising`, `deserialiser`, `deserialisers`, `deserialisation` |
  | `tokenise` | `tokenise`, `tokenises`, `tokenised`, `tokenising`, `tokeniser`, `tokenisers`, `tokenisation` |
  | `virtualise` | `virtualise`, `virtualises`, `virtualised`, `virtualising`, `virtualiser`, `virtualisers` (`virtualisation` is in group 1) |
  | `rasterise` | `rasterise`, `rasterises`, `rasterised`, `rasterising`, `rasteriser`, `rasterisers`, `rasterisation` |
  | `parameterise` | `parameterise`, `parameterises`, `parameterised`, `parameterising`, `parameterisation` |
  | `denormalise` | `denormalise`, `denormalises`, `denormalised`, `denormalising`, `denormalisation` |
  | `initialise` | `initialiser`, `initialisers` (the others are in group 1) |  | `anonymise` | `anonymise`, `anonymises`, `anonymised`, `anonymising`, `anonymiser`, `anonymisers`, `anonymisation` |
  | `canonicalise` | `canonicalise`, `canonicalises`, `canonicalised`, `canonicalising`, `canonicalisation` |
  | `discretise` | `discretise`, `discretises`, `discretised`, `discretising`, `discretisation` |
  | Single forms | `authoriser`, `authorisers`, `capitaliser`, `capitalisers`, `categoriser`, `categorisers`, `componentise`, `componentisation`, `customisable`, `localisable`, `localiser`, `modularisation`, `optimisable`, `parallelisation`, `randomiser`, `randomisers`, `reinitialisation`, `sanitisation`, `uncategorised`, `unnormalised`, `unoptimised`, `unserialisable` |
  | `memoise` | `memoise`, `memoises`, `memoised`, `memoising`, `memoisation` |

- **WORD-3** Group 3, the other British words the trial found, with their forms at level 70 or below whose American
  spelling the settings accept. These 35 go on the list:
  - `behaviour`, `behaviours`, `behavioural`, `behaviourally`, `behaviourism`, `behaviourist`, `behaviourists`,
    `behaviouristic`, `misbehaviour`;
  - `neighbour`, `neighbours`, `neighboured`, `neighbouring`, `neighbourhood`, `neighbourhoods`, `neighbourly`,
    `neighbourliness`, `unneighbourly`;
  - `defence`, `defences`, `defenced`, `defencing`, `defenceless`, `defencelessly`, `defencelessness`;
  - `licence`, `licences`, `licenced`, `licencing`;
  - `travelled`, `traveller`, `travellers`, `travelling`, `travellings`;
  - `greyscale->grayscale`, which VarCon does not have. For the rest, the American side is VarCon's.
- **WORD-3a** Group 4, the common British spellings of other kinds (owner). Every other pair at level 50 or below goes
  on the list when the settings refuse the British form today and accept the American spelling, VarCon does not tag the
  British form `A` or `A.` on any line, and WORD-6 does not keep it off. `offence`, `colourful`, `favourable`,
  `kilometre`, `manoeuvre` and `jewellery` are among them. The group adds 315 entries.
- **WORD-4** Possessives. Every word on the list, old or new, gets an entry for its possessive when VarCon has one, at
  any level: `colour's->color's`, with a straight apostrophe. An entry matches one exact form, so `colour->color` does
  not cover `colour's`. This adds 667 entries, 169 of them for the 580 words on the list today. A verb such as
  `normalise` has no possessive in VarCon and gets none.
- **WORD-5** The base settings' `words` array, which holds `commitlint` today, also gets 71 correct American words that
  cspell does not know, so that their British forms can be listed (owner; which ones is the session's call):
  - ten for groups 2 and 3: `anonymization`, `grayscale`, `parameterizes`, `parameterizing`, `rasterizer`,
    `rasterizers`, `rasterizes`, `rasterizing`, `virtualizers` and `virtualizes`;
  - 61 for group 1, the ordinary ones among the roughly 620 whose American spelling the settings refuse:
    `annualize`, `annualizes`, `annualizing`, `axiomatize`, `axiomatized`, `axiomatizes`, `characterizers`,
    `containerizations`, `cozied`, `cozying`, `crystallizations`, `delocalized`, `delocalizes`, `delocalizing`,
    `dialyzers`, `equalizations`, `essentializes`, `evangelizers`, `globalizations`, `idealizers`, `incentivizes`,
    `incentivizing`, `internalizations`, `linearizes`, `linearizing`, `maximizations`, `minimizations`,
    `mischaracterizes`, `modularizes`, `parametrizations`, `parametrizing`, `pluralizations`, `polarizers`,
    `popularizers`, `pressurizations`, `prioritizations`, `quantizations`, `racializes`, `randomizations`,
    `reauthorizations`, `recapitalizations`, `regularizations`, `renationalize`, `renationalizes`, `renationalizing`,
    `resynthesizes`, `revitalizations`, `ruggedized`, `ruggedizes`, `ruggedizing`, `sensitizer`, `solubilizes`,
    `stabilizations`, `subspecializes`, `symmetrizations`, `systematizations`, `underutilize`, `underutilizes`,
    `underutilizing`, `unionizers`, `vectorizing`.

  Any other pair whose American side the settings refuse stays off, as the 1.1.0 spec's LIST-6 says. Those are forms
  hardly anybody writes, such as `organizabler` and `brutalizations`.
- **WORD-6** Outside what a repository has allowed itself (see [Risks](#risks)), only a word that passes today can newly
  block a message, so each of those was judged, by the 1.1.0 spec's LIST-2 (refuse it when Americans normally spell it
  another way) and LIST-3 (leave it off when it is commonly something else, such as a code identifier). For a word
  refused already, the risk is that the refusal names a wrong American spelling. Regular endings such as "-ise",
  "-ising" and "-isation" are nearly always right, so the session read only the pairs with other endings, the short
  words, and the stems that end like `revise`, `comprise` and `precise`. In group 4 it read every pair. These are its judgments, for the owner to check
  here. The "On" rows are the new words that pass today:

  | Decision | Words | Why |
  |---|---|---|
  | Off | `prise`, `prised`, `prises`, `reprised`, `mise` | correct American words, named to the owner during the brainstorm |
  | Off | `misadvise` | the correct spelling; VarCon's `misadvize` is wrong |
  | Off | `adonises` | also the plural of "Adonis" |
  | Off | `blowsy`, `blowsier`, `blowsiest`, `frowsy`, `frowsier`, `frowsiest` | Americans normally write them so too |
  | Off | `visard`, `visards` | in doubt |
  | Off | `analyser`, `analysers` | refused in messages today, but part of a browser API's names, such as `AnalyserNode`, which pass today in TypeScript files |
  | Off | `Elisabethville` | a place name |
  | Off | `prising`, `priser`, `prisers`, `previse`, `comprisable`, `wisen`, `surprisal`, `camise`, `frise`, `frisette`, `frisettes`, `bise`, `hydrolysate`, `hydrolysates` | refused today, but correct American words, or VarCon's "z" spelling is wrong |
  | Off | `autolyses`, `autocatalyses`, `plasmolyses`, `overanalyses` | correct American plurals, of `autolysis` and the like |
  | Off | `vocalise`, `gourmandise`, `autolyse` | also nouns that Americans write so; their other forms stay on |
  | Off | `seisin`, `seisins`, `seisings`, `seisable`, `seiser`, `seisers`, `disseise`, `disseisin` | legal terms Americans write so too |
  | Off (group 4) | `extraverted`, `extraverts`, `straightjacketed`, `straightjacketing`, `straightjackets`, `kindergartener`, `kindergarteners`, `diss`, `epaulette`, `epaulettes`, `shaykh`, `shaykhs` | Americans normally write them so too |
  | Off (group 4) | `connexion`, `connexions` | the name of a Python library |
  | Off (group 4) | `groyne`, `groyned`, `groyning`, `groynes`, `cicatrice`, `patinae`, `phantasying`, `drouth`, `drouthes`, `arboures`, `oesophaguses`, `wizzes` | VarCon's American spelling is another word, or not the one to suggest |
  | Off (group 4) | `arsehole`, `arseholes`, `faggoted` | a refusal should not suggest their American spelling |
  | Off | `metallise` and `albuminise`, with all their forms | VarCon's American spelling, `metalize` or `albumenize`, is not the usual one |
  | On | `aphorise`, `bartisans`, `canalise`, `cognisable`, `cognise`, `cognised`, `cognises`, `cognising`, `dialyser`, `divinise`, `elegise`, `elegised`, `elegises`, `eternise`, `feminise`, `focalised`, `focalises`, `kyanising`, `novelising` | Americans write the "z" |
  | On | `resynchronise`, `resynchronised`, `resynchronises`, `resynchronising`, `resynchronisation`, `resynchronisations` | Americans write the "z" |
  | On | `memoise`, `memoised`, `memoisation`, `anonymise`, `anonymises`, `anonymising`, `anonymiser`, `anonymisers` (group 2) | Americans write the "z" |

  The session also searched the nine repositories that the 1.1.0 spec's LIST-4 names for the words and possessives that
  pass today and go on the list, in the files and commit messages of each default branch, splitting names into words. It
  found only forms of `memoise`, four times in one repository, in prose an American writer would spell with a "z". So
  the search takes no word off.

  A word kept off has no possessive entry either. The possessives that pass today and go on the list are those of 22
  listed words: `abetter`, `acknowledgement`, `ageing`, `armour`, `catalogue`, `chiseller`, `clarinettist`, `convertor`,
  `dentine`, `dialyser`, `grey`, `mollusc`, `moveable`, `resynchronisation`, `smoulder`, `thraldom`, `tranquillity`,
  `tyre`, `verandah`, `wainscotting`, `whizz` and `wilfulness`.
- **WORD-7** The 580 existing entries stay as they are. Every entry is lower case, appears once, and the whole list is
  in alphabetical order by its British form, as the list test sorts it. The draft has 4,281 entries.

### Tests

- **TEST-20** The list test (`test/list.test.mjs`) allows a possessive entry: both sides end in `'s`, and the same entry
  without the `'s` is on the list too. Its other checks stay, and cover the new entries as they are: every British form
  is refused, every American side is accepted, and the order holds.
- **TEST-21** The test of correct words that must pass also holds `analyses`, `paralyses`, `apprise`, `prise`,
  `misadvise` and `blowsy`, beside `reprised` and `mise`, which it has. `analyser`, `prising`, `previse`
  and `surprisal` are checked only to be off the list, since the settings refuse them as unknown in plain text.
- **TEST-22** A test holds a sample of the words this item exists for, each with its American spelling: `behaviour`,
  `normalise`, `serialise`, `serialiser`, `memoise`, `tranquillise`, `americanise`, `neighbour`, `defence`, `licence`,
  `greyscale`, `travelling`, `offence`, `colourful`, `underutilise`, `colour's` and `behaviour's`.
- **TEST-23** In the tests' scratch repository, where the package is installed from its tarball, a message with
  `Behaviour's` is refused and names `Behavior's`, and a message with `grayscale` is accepted. The existing test that a
  word list cannot lift a listed word, in `test/rules.test.mjs`, stays as it is: it tries `colour`, and cspell treats
  every entry alike.

### The README

- **DOC-20** The README says that a word newly on the British list is refused even where a repository's word list
  already holds it, so a repository that updates may see a word refused that it had allowed, and that the fix is the
  American spelling, or `ignoreWords` when the word is right for the repository.
- **DOC-21** Its `ignoreWords` text says a possessive needs an entry of its own, as a plural does.
- **DOC-22** "What it checks" says which British spellings the list covers: most of those with an "s" for a "z", and
  many of other kinds, but not all. One it does not cover is refused by name only.
- **DOC-23** "How long a check takes" gives the time through husky measured again with the new list, over ten commits as
  now, and the Husky.Net time measured again or left out.
- **DOC-24** The .NET example, which pins this package at 1.1.0, pins 1.2.0.
- **DOC-25** Where the README describes `cspell-base.json` as English, the British list and the word `commitlint`, it
  says it also accepts some American words cspell does not know, with `grayscale` as the example.

### The release

- **REL-20** The words ship in a minor release, 1.2.0, as the README's "Versions and releases" says for new entries. The
  commit that adds them is a `feat` whose subject says more British spellings are refused, since the release notes are
  made from it. Its body says that a word in a repository's word list can start being refused, and that `ignoreWords`
  allows it.
- **REL-21** The live check, the steps a person follows to see the change working, has two parts. Before the branch is
  handed over, in a scratch repository with the package installed from this branch's tarball: a message with `organised`
  is refused and names `organized`; one with `colour's` names `color's`; with `behaviour` added to the word list, a
  message with it is still refused; and the corrected messages commit, one with `grayscale` among them. After the
  release, npm shows 1.2.0, and the same steps pass with the package installed from npm. The work item is validated
  after the second part.

## Alternatives considered

- **Only the 69 words the trial found.** Rejected by the owner: the next repository will use forms this one did not,
  such as `organised` beside `organise`.
- **VarCon at every level,** 8,563 "s" for "z" words. Rejected (session's call): the rest are hardly ever written, and
  every entry adds to the time of each commit's check.
- **British spellings of other kinds above level 50 too,** about 590 more. Left out (session's call): VarCon's pairs of
  other kinds need reading one by one, as the 29 that WORD-6 keeps off show, and these are rare.
- **Level 50, as in 1.1.0.** Rejected: 1.1.0 stopped there because each word had to be judged by hand. Nearly all of the
  "s" for "z" words are refused already, so they can go on by rule, and the owner wants more words.
- **cspell's `suggestWords`,** which names a preferred spelling without refusing a word the dictionary knows. Rejected:
  a repository could still add the British word to its word list, which is what this work is to stop.
- **Judging every pair by hand, twice, as 1.1.0 did.** Rejected (session's call): a word that is refused already
  rarely blocks anything new, so WORD-6 reads only those that can, and those with a doubtful American spelling.
- **Accepting no more American words than the trial's words need,** and leaving `underutilise` and `vectorising` off the
  list. Rejected by the owner: they are words people write, and would go into a repository's word list.
- **A rule in `spell.mjs` that turns "ise" into "ize",** in place of a list. Rejected (session's call): it would not
  reach a repository's own cspell run on its files, and it would need a list of exceptions such as `advise` and
  `exercise`.

## Risks

- **A correct word is refused.** WORD-1 drops words that are also correct American, WORD-6 judges each one that passes
  today, and TEST-21 guards the known cases. A repository can allow one at once with `ignoreWords`, or pin 1.1.0.
- **A repository's checks fail when it updates,** because its word list holds a word that is now listed, or because a
  dictionary for one programming language knows a British word. cspell's dictionaries for Elixir, F# and Makefiles hold
  `behaviour`, the one for Python `initialise`, the one for data science `analyse`, and the one for Makefiles
  `sanitised`; in such files the word passes today. This is accepted: a British word in a word list is what the work is
  to catch, the owner named `behaviour`, and `ignoreWords` covers the rest. That includes `@behaviour`, which is
  Elixir's own syntax: by LIST-3 the word would stay off as `analyser` does, but it is the word this work was opened
  for, and none of the nine repositories searched (WORD-6) holds Elixir code. DOC-20 says so. The update's pull request
  shows the findings in files before it merges.
- **Each commit takes longer to check.** Timed in turn with today's list on the owner's Linux machine, in runs of five
  while it was busy with other work, the draft took 0.2 to 0.6 seconds longer a message: 1.7 to 2.1 seconds against 1.3
  to 1.7. This is accepted (session's call). If the new list is more than 0.8 seconds slower than the old one when both
  are timed in turn for DOC-23, the builder stops and asks the owner, rather than shortening the list.
- **cspell's dictionaries change,** and an American side stops being accepted. The list test fails when this
  repository's dependencies move.
- **A repository that allows a word such as `grey` with `ignoreWords` has `grey's` newly refused.** It adds an entry for
  it (DOC-21).

## Left to the builder

- How the entries are made from VarCon. The session's scripts and its draft of the whole list, `draft-entries.json`, are
  on the owner's computer, in the repository's git folder under
  `yak-reports/2026-12-19-add-unlisted-british-spellings/data/`; the word data is under
  `yak-reports/2026-12-18-british-list-armour-mould/data/`. Elsewhere, download `varcon.txt` again. Neither the scripts
  nor the data are committed: as in 1.1.0, VarCon gives the list once and is not a build step.
- How the plan shows the entries, so long as the owner can read the words of WORD-2, WORD-3 and WORD-6 in it.
- The README's exact wording, and how the tests are split among files. This repository's own lint runs cspell on both,
  so British examples there need a `cspell:ignore` comment, as the present ones have.
- How the commits are split, so long as the one that adds the words is a `feat`.
