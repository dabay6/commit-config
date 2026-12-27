# A longer British-to-American list: implementation plan

**Goal:** Refuse the everyday British spellings that pass today, name the American spelling in a refused commit
message, and document a way to allow a listed word that works, all ready to release as 1.1.0.

**Architecture:** The list stays one array in `cspell-base.json`, longer by the words judged below. `spell.mjs` prints
the suggestion cspell already returns. The README is corrected and carries the notices of the data the list came from.
Nothing else in the package changes, and it gains no dependency.

**Spec:** docs/specs/2026-12-18-british-list-armour-mould-design.md

**Implements:** LIST-1 to LIST-7, REVIEW-1 to REVIEW-3, MSG-1, MSG-2, DOC-10 to DOC-14, TEST-10 to TEST-13, REL-10 to REL-13

## The words

All 701 candidates (LIST-1) were judged twice: by the session, and by a fresh reader who had the rules and the proposed
American spellings but none of the session's decisions (REVIEW-1, REVIEW-2). They agreed that 508 go on and
122 stay off. The other 71 were doubtful, nearly all because the two disagreed, and the owner decided them: 17
on, 54 off. So 525 words go on, and with the 55 existing entries the list has 580.

### Doubtful: decided by the owner

The owner decided each of these on 2026-12-18 (REVIEW-3). `kerb` and `queueing` are the two that LIST-5 names and that
stay off. `moulding` and `mouldings` are not here, though the reader would leave them off: LIST-5 puts every form of
`mould` on.

| Word | American | Decision | Why it is doubtful |
|---|---|---|---|
| `abridgement` | `abridgment` | Off | commonly written by Americans alongside the form without e |
| `abridgements` | `abridgments` | Off | commonly written by Americans alongside the form without e |
| `absinth` | `absinthe` | Off | normal American name of the plant (absinth wormwood) |
| `absinths` | `absinthes` | Off | normal American name of the plant (absinth wormwood) |
| `acknowledgements` | `acknowledgments` | On | commonly written by Americans alongside the form without e |
| `aeons` | `eons` | Off | common American variant; Gnostic term and proper name (Aeon) |
| `amphitheatre` | `amphitheater` | Off | common in names of American venues (Shoreline Amphitheatre) |
| `cageyness` | `caginess` | Off | the regular form of American "cagey" |
| `catalogued` | `cataloged` | On | commonly written by Americans |
| `catalogues` | `catalogs` | On | commonly written by Americans |
| `cataloguing` | `cataloging` | On | commonly written by Americans |
| `councillor` | `councilor` | On | councilor is usual, but some American cities use councillor as the official title |
| `cyphers` | `ciphers` | Off | Cypher query language; normal American spelling of the rap cypher |
| `descendent` | `descendant` | Off | accepted American adjective |
| `dietician` | `dietitian` | Off | commonly written by Americans |
| `dieticians` | `dietitians` | Off | commonly written by Americans |
| `drily` | `dryly` | Off | common in American edited prose |
| `exorcize` | `exorcise` | Off | not a British spelling; -ize variant used by Americans |
| `exorcized` | `exorcised` | Off | not a British spelling; -ize variant used by Americans |
| `exorcizes` | `exorcises` | Off | not a British spelling; -ize variant used by Americans |
| `exorcizing` | `exorcising` | Off | not a British spelling; -ize variant used by Americans |
| `glycerine` | `glycerin` | Off | commonly written by Americans |
| `greys` | `grays` | On | color map name (ColorBrewer and matplotlib Greys); proper name |
| `guerilla` | `guerrilla` | Off | common American variant, not a British spelling |
| `guerillas` | `guerrillas` | Off | common American variant, not a British spelling |
| `imbedding` | `embedding` | Off | established in American mathematics (invariant imbedding) |
| `kaftan` | `caftan` | Off | commonly written by Americans |
| `kaftans` | `caftans` | Off | commonly written by Americans |
| `kerb` | `curb` | Off | abbreviation of Kerberos in code |
| `kerosine` | `kerosene` | Off | American technical and industry spelling, not British |
| `lasagne` | `lasagna` | Off | name of a Python library; common on American packaging |
| `leveller` | `leveler` | On | proper name (the Levellers) |
| `levellers` | `levelers` | On | proper name (the Levellers) |
| `lupins` | `lupines` | Off | proper name (Lupin); American crop and allergen name |
| `lustring` | `lustering` | Off | normal name of a silk fabric |
| `modeller` | `modeler` | On | name of a tool (MODELLER) |
| `moustache` | `mustache` | On | commonly written by Americans |
| `moustaches` | `mustaches` | On | commonly written by Americans |
| `moveable` | `movable` | On | commonly written by Americans |
| `moveables` | `movables` | On | commonly written by Americans |
| `mynahes` | `mynas` | Off | common American spelling |
| `nitroglycerine` | `nitroglycerin` | Off | commonly written by Americans |
| `nosey` | `nosy` | Off | commonly written by Americans, not a British spelling |
| `nought` | `naught` | Off | a different word in American use: zero, or noughts and crosses |
| `noughts` | `naughts` | Off | a different word in American use: zero, or noughts and crosses |
| `orthopaedic` | `orthopedic` | Off | many American institutions use it in their names; common in American medicine (American Academy of Orthopaedic Surgeons) |
| `orthopaedics` | `orthopedics` | Off | many American institutions use it in their names; common in American medicine (American Academy of Orthopaedic Surgeons) |
| `orthopaedist` | `orthopedist` | Off | common in American medicine (American Academy of Orthopaedic Surgeons) |
| `phantasied` | `fantasied` | Off | psychoanalytic term; proper name (Phantasy Star) |
| `phantasies` | `fantasies` | Off | psychoanalytic term; proper name (Phantasy Star) |
| `phantasy` | `fantasy` | Off | psychoanalytic term; proper name (Phantasy Star) |
| `prise` | `pry` | Off | a different word (American "pry"), and French; this form means to lever open; the American word is pry |
| `prised` | `pried` | Off | a different word (American "pry"), and French; this form means to lever open; the American word is pry |
| `prises` | `pries` | Off | a different word (American "pry"), and French; this form means to lever open; the American word is pry |
| `protestor` | `protester` | Off | commonly written by Americans |
| `protestors` | `protesters` | Off | commonly written by Americans |
| `queueing` | `queuing` | Off | queueing theory is spelled so in American texts; normal American spelling (queueing theory) |
| `racoon` | `raccoon` | On | name of a tool (the racoon IKE daemon) |
| `saviour` | `savior` | On | common in American religious writing |
| `sizeable` | `sizable` | Off | Americans write both; commonly written by Americans |
| `smidgeon` | `smidgen` | Off | commonly written by Americans |
| `smidgeons` | `smidgens` | Off | commonly written by Americans |
| `straightjacket` | `straitjacket` | Off | commonly written by Americans |
| `sulphurs` | `sulfurs` | Off | normal American name of the butterflies |
| `synch` | `sync` | Off | common code abbreviation of synchronization |
| `theatres` | `theaters` | On | common in American company names (AMC Theatres) |
| `tranquillity` | `tranquility` | On | commonly written by Americans |
| `unshakeable` | `unshakable` | Off | commonly written by Americans |
| `waggoner` | `wagoner` | Off | American surname and place name |
| `whirr` | `whir` | Off | commonly written by Americans |
| `whirrs` | `whirs` | Off | commonly written by Americans |

### Off, and why

- `accoutrement`, `accoutrements`, `bandana`, `bandanas`, `chaperone`, `chaperones`, `flyer`, `flyers`, `likeable`,
  `likeableness`, `omelette`, `omelettes`, `oversized`: normal American spelling.
- `adaptor`, `adaptors`: code identifiers: FluentValidation's ChildValidatorAdaptor, found in one of the owner's .NET repositories.
- `aeon`: a proper name.
- `amidst`, `onwards`: a word Americans also write, beside amid and onward.
- `amoebae`, `formulae`, `tempi`, `virtuosos`: a normal American plural.
- `arse`, `arses`: a different word Americans also write, not a spelling of "ass".
- `bannister`: a surname.
- `barque`, `barques`: the ship, spelled so to tell it from bark.
- `blowsier`, `blowsiest`, `blowsy`, `fogey`, `fogeys`, `frowsier`, `frowsiest`, `frowsy`, `worshipped`, `worshipper`,
  `worshippers`, `worshipping`: the usual American spelling.
- `briar`, `briars`, `crozier`, `croziers`, `eying`, `foregather`, `foregathered`, `foregathering`, `foregathers`,
  `mynah`, `numbskull`, `numbskulls`, `ochre`, `ochred`, `ochres`, `ochring`, `preterite`, `preterites`, `racquet`,
  `racquets`, `saleable`, `slyer`, `slyest`, `tsar`, `tsars`, `tumbril`, `tumbrils`, `veldt`, `veldts`: common
  American spelling.
- `caulkings`: the plural of caulking, not of caulk.
- `chimaera`, `chimaeras`: the fish, whose name is spelled so.
- `collectable`, `collectables`: code and memory talk: garbage-collectable.
- `cypher`: Cypher, the graph query language.
- `empanel`, `empanels`: the usual American legal spelling.
- `extravert`: the usual spelling in American psychology.
- `faggoting`: obscure, and the list should not carry the word.
- `filtrable`: the usual spelling in American medicine.
- `flautist`, `flautists`: a different word Americans also use, beside flutist.
- `goodie`: a normal American word, as in goodies.
- `hah`, `hoorayed`, `hooraying`, `hoorays`, `hurray`, `hurrayed`, `hurraying`, `hurrays`: a different interjection,
  not a spelling.
- `ikon`, `ikons`, `saki`, `sakis`, `tiro`, `tiros`: a proper name, or another word.
- `imposter`, `imposters`: common American spelling, as in imposter syndrome.
- `liquify`: the name of a tool.
- `louvre`: the Louvre, a proper name.
- `lupin`, `lustre`, `macintosh`, `macintoshes`, `matt`, `matts`: a proper or product name.
- `marshalled`, `marshalling`: code identifiers: .NET's Marshalling namespace, Java's MarshalledObject.
- `mitre`: MITRE, the organization behind CVE and ATT&CK.
- `mums`: also chrysanthemums, and "mum's the word".
- `reprised`: normal American spelling; LIST-2 names it.
- `sabre`, `sabres`: proper names.
- `sepulchre`: the usual American spelling, as in Holy Sepulchre.
- `spectre`: Spectre, the processor vulnerability.
- `spilt`: Americans also write it, as in spilt milk.
- `spiraea`, `spiraeas`: the plant's scientific name.
- `sweepstake`: a normal singular.
- `throughway`, `throughways`: a different word from thruway.
- `whisky`: the correct spelling for Scotch.

### On

The entries of Task 2's `cspell-base.json` that are not among today's 55. Their American sides are
VarCon's, except `empanelled`, whose American spelling is `empaneled`, the word itself, not VarCon's `impaneled`.

### What the repositories hold

The candidates were searched for on 2026-12-18 in the nine repositories' files and commit messages, on each default
branch (LIST-4), and each word found was read. Three were correct uses: `adaptor` in FluentValidation's
`ChildValidatorAdaptor` and `macintosh` in browser names (each in a private .NET repository), and `oversized`. They are off, as are
`onwards`, `queueing` and `sizeable`, which the search also found. The rest are British spellings to fix, or to allow with `ignoreWords`, when each repository moves onto the
package:

- **The owner's work tracker:** `enrolment` (about 780 lines), `enrols` (51), `tunnelled` (8), `honouring` (2),
  `equalled`, `relabelling`.
- **A private .NET repository:** `greyed` (41), `centring` (8), `honouring` (4), `unlabelled` (4), `dialling` (3), `greys`
  (2), `rigour` (2), `catalogues`, `tunnelled`, and `savour` in a saved reply from Brickset, which is data, not prose.
- **brick-part-data:** `moulds` (2), and `mould` (2) in an LDraw part's own name, which is right as it is: that
  repository allows it.
- **A second private .NET repository:** `honouring` (5), `funnelling` (2), `unlabelled`.
- **The work tracker's companion repository:** `enrolment`. **Another private repository:** `centring`.
  **yak-analyzer:** `unlabelled`, in a spec. **eslint-config** and **biome-config:** none.

## Global constraints

- The 55 existing entries stay as they are; the list is in alphabetical order of the British form (LIST-7).
- The refusal reads `Spelling error found in subject: colour (use color)`, in the case written; several preferred
  suggestions are joined with "or"; a word with none is printed alone (MSG-1, MSG-2).
- cspell's full suggestions stay off: `generateSuggestions: false` (MSG-2).
- The words ship in a `feat` commit whose subject says more British spellings are refused, so release-please makes
  1.1.0 and its notes from it (REL-10).
- Nothing is released or published from this branch; the owner merges and publishes (REL-11).

## Decisions made here

- **Three commits:** the refusal (`fix`), the words (`feat`), the README (`docs`). Together they make one minor release.
- **The notices** are a section of the README under "License", since the spec puts them there.
- **The list's tests** are a new file, `test/list.test.mjs`, which checks the settings with `cspell-lib` directly, so it
  needs no scratch repository and runs in a second or two. What a consumer sees is tested in `test/rules.test.mjs`.
- **The README is spell-checked,** so its British examples and the notices' names are ignored by a comment in it, which
  GitHub and npm do not show.

## Review focus

- **cspell's limits on how much it reports.** It stops at 100 problems by default, so a test of the whole list would see
  only part of it. `test/list.test.mjs` raises both limits to the list's length and compares the whole result (Task 2).
- **A spelling cspell prefers for a word that is not on the list** is printed too. Pinned with `abbort`, which has two
  (Task 1).
- **A repository's own `flagWords` entry with no suggestion** has no preferred spelling and prints alone, by the same
  branch `qwxzt` tests (Task 1).
- **`tar` on Windows,** used to read the packed README, ships with Windows and reads `.tgz` files. CI's Windows run
  covers it (Task 3).

### Task 1: The refusal names the spelling to use

**Implements:** MSG-1, MSG-2, DOC-11, TEST-12

**Test:** `node --test test/rules.test.mjs`

**Files:** `spell.mjs`, `test/rules.test.mjs`

**Interfaces:**
- Consumes: `suggestionsEx` on each issue `spellCheckDocument` returns: `word`, `isPreferred`, and
  `wordAdjustedToMatchCase` when the case differs.
- Produces: the refusal's text, `<word> (use <spelling>)`, which the README in Task 3 shows.

- [ ] **Step 1: Write the failing test**

```js edit path=test/rules.test.mjs
<<<<<<< find
// cspell:ignore chekc qwxzt zorbleflux frobnak colour zorblax gibberishx
=======
// cspell:ignore chekc qwxzt zorbleflux frobnak colour colours zorblax gibberishx abbort
>>>>>>> replace
<<<<<<< find
test("without the consumer's config the commit settings apply alone (RULE-3)", () => {
=======
test('a refusal names the spelling to use, in the case written, when cspell prefers one (MSG-1, MSG-2)', () => {
  assert.ok(refused('fix: fix the colour\n', 'cspell/subject').includes('subject: colour (use color) ['));
  assert.ok(refused('fix: Colour the line\n', 'cspell/subject').includes('subject: Colour (use Color) ['));
  assert.ok(refused('fix: abbort the run\n', 'cspell/subject').includes('subject: abbort (use abort or abbot) ['));
  assert.ok(refused('fix: add the qwxzt\n', 'cspell/subject').includes('subject: qwxzt ['));
});

test('a listed word passes through ignoreWords, not through the word list, in messages and files (DOC-11)', () => {
  const config = join(FOLDER, 'cspell.json');
  const words = join(FOLDER, '.cspell', 'project-words.txt');
  const savedConfig = readFileSync(config, 'utf8');
  const savedWords = readFileSync(words, 'utf8');

  try {
    writeFileSync(words, `${savedWords}colour\n`);
    refused('fix: fix the colour\n', 'cspell/subject');
    assert.equal(fileSpells('fix the colour'), false);

    writeFileSync(words, savedWords);
    writeFileSync(config, JSON.stringify({ ...JSON.parse(savedConfig), ignoreWords: ['colour'] }));
    passes('fix: fix the colour\n');
    passes('fix: Colour the line\n');
    assert.equal(fileSpells('fix the colour'), true);
    refused('fix: fix the colours\n', 'cspell/subject');
  } finally {
    writeFileSync(config, savedConfig);
    writeFileSync(words, savedWords);
  }
});

test("without the consumer's config the commit settings apply alone (RULE-3)", () => {
>>>>>>> replace
```

Run: `node --test test/rules.test.mjs`

Expected: the MSG-1 test fails; the `ignoreWords` test passes already, since it pins what cspell does today.

- [ ] **Step 2: Print the preferred spelling**

```js edit path=spell.mjs
<<<<<<< find
/**
 * The words cspell does not accept in a text, with the commit settings merged under the consumer's own config.
 *
 * @param {string | null | undefined} text - The part of the message.
 * @returns {Promise<string[]>} Each word cspell refused, in order.
=======
/**
 * A refused word as the refusal names it: with the spelling cspell prefers, such as a British-list entry's American
 * side, or alone when cspell prefers none.
 *
 * @param {{ suggestionsEx?: { isPreferred?: boolean, word: string, wordAdjustedToMatchCase?: string }[], text: string }} issue -
 * What cspell reported.
 * @returns {string} The word, and what to write in its place, in the case it was written in.
 */
const describe = ({ suggestionsEx = [], text }) => {
  const preferred = suggestionsEx
    .filter(({ isPreferred }) => {
      return isPreferred;
    })
    .map(({ word, wordAdjustedToMatchCase }) => {
      return wordAdjustedToMatchCase ?? word;
    });

  return preferred.length === 0 ? text : `${text} (use ${preferred.join(' or ')})`;
};

/**
 * The words cspell does not accept in a text, with the commit settings merged under the consumer's own config.
 *
 * @param {string | null | undefined} text - The part of the message.
 * @returns {Promise<string[]>} Each word cspell refused, in order, as the refusal names it.
>>>>>>> replace
<<<<<<< find
  return issues.map((issue) => {
    return issue.text;
  });
=======
  return issues.map(describe);
>>>>>>> replace
```

Run: `node --test test/rules.test.mjs`

Expected: every test passes.

- [ ] **Step 3: Commit**

```sh
git commit -am "fix: name the American spelling in a refused message"
```

Expected: the hook accepts the message.

### Task 2: The words

**Implements:** LIST-1 to LIST-7, REVIEW-1 to REVIEW-3, TEST-10, TEST-11, REL-10

**Test:** `node --test test/list.test.mjs`

**Files:** `cspell-base.json`, `test/list.test.mjs`

**Interfaces:**
- Consumes: the decisions under "The words".
- Produces: `cspell-base.json`'s `flagWords`, 580 entries.

- [ ] **Step 1: Write the failing test**

```js path=test/list.test.mjs
// cspell:ignore armour mould moulded mise
import { readSettings, spellCheckDocument } from 'cspell-lib';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { ROOT } from './helpers.mjs';

/** The package's base settings, which hold the British list. */
const BASE = join(ROOT, 'cspell-base.json');

/** The British list's entries, as written. */
const ENTRIES = JSON.parse(readFileSync(BASE, 'utf8')).flagWords;

/** Each entry's British form and American spelling. */
const PAIRS = ENTRIES.map((entry) => {
  return entry.split('->');
});

/** The British forms alone. */
const BRITISH = PAIRS.map(([british]) => {
  return british;
});

/** Correct words that must never be on the list; the last three were wrong catches when it was first drafted. */
const CORRECT = ['dialogue', 'disc', 'axe', 'analogue', 'oversized', 'reprised', 'prev', 'ren', 'mise'];

/**
 * The words of a list that the package's base settings refuse.
 *
 * @param {string[]} words - The words.
 * @returns {Promise<string[]>} Those refused, in order.
 */
const refusedOf = async (words) => {
  const settings = await readSettings(pathToFileURL(BASE));
  const { checked, issues } = await spellCheckDocument(
    { languageId: 'plaintext', text: words.join('\n'), uri: pathToFileURL(join(ROOT, 'words.txt')).href },
    { generateSuggestions: false, noConfigSearch: true },
    { ...settings, maxDuplicateProblems: words.length, maxNumberOfProblems: words.length }
  );

  assert.ok(checked);

  return issues.map(({ text }) => {
    return text;
  });
};

test('every entry is british->american in lower case, once, in alphabetical order (LIST-6, LIST-7, TEST-10)', () => {
  for (const entry of ENTRIES) {
    assert.match(entry, /^[a-z]+->[a-z]+$/);
  }

  assert.deepEqual(BRITISH, [...new Set(BRITISH)].sort());
});

test('every British form is refused, and every American spelling passes (TEST-10)', async () => {
  const american = PAIRS.map(([, word]) => {
    return word;
  });

  assert.deepEqual(await refusedOf(BRITISH), BRITISH);
  assert.deepEqual(await refusedOf(american), []);
});

test('armour and mould are on the list, with their other forms (LIST-5)', () => {
  for (const entry of ['armour->armor', 'mould->mold', 'moulded->molded']) {
    assert.ok(ENTRIES.includes(entry), entry);
  }
});

test('correct words are off the list and pass (TEST-11)', async () => {
  assert.deepEqual(
    CORRECT.filter((word) => {
      return BRITISH.includes(word);
    }),
    []
  );
  assert.deepEqual(await refusedOf(CORRECT), []);
});
```

Run: `node --test test/list.test.mjs`

Expected: the `armour` and `mould` test fails; the others pass on today's 55 entries.

- [ ] **Step 2: Write the list**

```json path=cspell-base.json
{
  "$schema": "https://raw.githubusercontent.com/streetsidesoftware/cspell/main/cspell.schema.json",
  "version": "0.2",
  "language": "en",
  "words": ["commitlint"],
  "flagWords": [
    "abetter->abettor",
    "abetters->abettors",
    "acknowledgement->acknowledgment",
    "acknowledgements->acknowledgments",
    "aerofoil->airfoil",
    "aerofoils->airfoils",
    "ageing->aging",
    "ageings->agings",
    "amongst->among",
    "anaemia->anemia",
    "anaemias->anemias",
    "anaemic->anemic",
    "anaesthesia->anesthesia",
    "anaesthetic->anesthetic",
    "anaesthetist->anesthetist",
    "anaesthetize->anesthetize",
    "anaesthetized->anesthetized",
    "anaesthetizing->anesthetizing",
    "appal->appall",
    "appals->appalls",
    "apparelled->appareled",
    "apparelling->appareling",
    "arbour->arbor",
    "arbours->arbors",
    "ardour->ardor",
    "ardours->ardors",
    "armour->armor",
    "armoured->armored",
    "armourer->armorer",
    "armourers->armorers",
    "armouries->armories",
    "armouring->armoring",
    "armours->armors",
    "armoury->armory",
    "artefact->artifact",
    "artefacts->artifacts",
    "ascendent->ascendant",
    "barrelled->barreled",
    "barrelling->barreling",
    "baulk->balk",
    "baulked->balked",
    "baulking->balking",
    "baulks->balks",
    "bedevilled->bedeviled",
    "bedevilling->bedeviling",
    "behove->behoove",
    "behoved->behooved",
    "behoves->behooves",
    "belabour->belabor",
    "belaboured->belabored",
    "belabours->belabors",
    "bevelled->beveled",
    "beveller->beveler",
    "bevellers->bevelers",
    "bevelling->beveling",
    "biassed->biased",
    "biassing->biasing",
    "bushelled->busheled",
    "caesium->cesium",
    "cagy->cagey",
    "calibre->caliber",
    "calibres->calibers",
    "calliper->caliper",
    "cancelled->canceled",
    "cancelling->canceling",
    "candour->candor",
    "candours->candors",
    "carolled->caroled",
    "caroller->caroler",
    "carollers->carolers",
    "carolling->caroling",
    "catalogue->catalog",
    "catalogued->cataloged",
    "catalogues->catalogs",
    "cataloguing->cataloging",
    "caviare->caviar",
    "caviares->caviars",
    "cavilled->caviled",
    "cavilling->caviling",
    "centre->center",
    "centred->centered",
    "centres->centers",
    "centring->centering",
    "channelled->channeled",
    "channelling->channeling",
    "cheque->check",
    "chequer->checker",
    "chequered->checkered",
    "chequering->checkering",
    "chequers->checkers",
    "cheques->checks",
    "chilli->chili",
    "chillies->chilies",
    "chiselled->chiseled",
    "chiseller->chiseler",
    "chisellers->chiselers",
    "chiselling->chiseling",
    "civilising->civilizing",
    "clamour->clamor",
    "clamoured->clamored",
    "clamouring->clamoring",
    "clamours->clamors",
    "clangour->clangor",
    "clangoured->clangored",
    "clangours->clangors",
    "clarinettist->clarinetist",
    "clarinettists->clarinetists",
    "cognisance->cognizance",
    "colour->color",
    "coloured->colored",
    "colours->colors",
    "colourway->colorway",
    "colourways->colorways",
    "convertor->converter",
    "convertors->converters",
    "cosier->cozier",
    "cosies->cozies",
    "cosiest->coziest",
    "cosily->cozily",
    "cosiness->coziness",
    "cosy->cozy",
    "councillor->councilor",
    "counselled->counseled",
    "counselling->counseling",
    "counsellor->counselor",
    "counsellors->counselors",
    "crueller->crueler",
    "cruellest->cruelest",
    "cudgelled->cudgeled",
    "cudgelling->cudgeling",
    "curtsey->curtsy",
    "curtseyed->curtsied",
    "curtseying->curtsying",
    "curtseys->curtsies",
    "cyphered->ciphered",
    "cyphering->ciphering",
    "dentine->dentin",
    "dentines->dentins",
    "dependant->dependent",
    "despatch->dispatch",
    "despatched->dispatched",
    "despatches->dispatches",
    "despatching->dispatching",
    "devilled->deviled",
    "devilling->deviling",
    "dialled->dialed",
    "dialling->dialing",
    "diallings->dialings",
    "dialyse->dialyze",
    "dialysed->dialyzed",
    "disembowelled->disemboweled",
    "disembowelling->disemboweling",
    "dishevelled->disheveled",
    "dishevelling->disheveling",
    "distils->distills",
    "dowelled->doweled",
    "dowelling->doweling",
    "draughtier->draftier",
    "draughting->drafting",
    "draughty->drafty",
    "dreamt->dreamed",
    "drivelled->driveled",
    "drivelling->driveling",
    "duelled->dueled",
    "duelling->dueling",
    "duellist->duelist",
    "duellists->duelists",
    "dyking->diking",
    "empanelled->empaneled",
    "enamelled->enameled",
    "enamelling->enameling",
    "enamour->enamor",
    "enamoured->enamored",
    "enamouring->enamoring",
    "enamours->enamors",
    "endeavour->endeavor",
    "endeavoured->endeavored",
    "endeavouring->endeavoring",
    "enquire->inquire",
    "enquired->inquired",
    "enquires->inquires",
    "enquiries->inquiries",
    "enquiring->inquiring",
    "enquiry->inquiry",
    "enrol->enroll",
    "enrolment->enrollment",
    "enrols->enrolls",
    "equalled->equaled",
    "equalling->equaling",
    "eulogise->eulogize",
    "eviller->eviler",
    "evillest->evilest",
    "eyrie->aerie",
    "eyries->aeries",
    "faeces->feces",
    "favour->favor",
    "favoured->favored",
    "favouring->favoring",
    "favourite->favorite",
    "favours->favors",
    "fervour->fervor",
    "fervours->fervors",
    "fibre->fiber",
    "fibres->fibers",
    "flannelled->flanneled",
    "flavour->flavor",
    "flavoured->flavored",
    "flavouring->flavoring",
    "flavours->flavors",
    "focussed->focused",
    "focussing->focusing",
    "foetal->fetal",
    "foetid->fetid",
    "foetus->fetus",
    "foetuses->fetuses",
    "fuelled->fueled",
    "fuelling->fueling",
    "fulfil->fulfill",
    "fulfils->fulfills",
    "funnelled->funneled",
    "funnelling->funneling",
    "furore->furor",
    "furores->furors",
    "gambolled->gamboled",
    "gambolling->gamboling",
    "gaol->jail",
    "gaoled->jailed",
    "gaoler->jailer",
    "gaolers->jailers",
    "gaoling->jailing",
    "gaols->jails",
    "gelatine->gelatin",
    "gelatines->gelatins",
    "glamourize->glamorize",
    "glueing->gluing",
    "gobbledegook->gobbledygook",
    "goitre->goiter",
    "goitres->goiters",
    "gonorrhoea->gonorrhea",
    "gramme->gram",
    "grammes->grams",
    "gravelled->graveled",
    "gravelling->graveling",
    "grey->gray",
    "greyed->grayed",
    "greyer->grayer",
    "greyest->grayest",
    "greying->graying",
    "greyish->grayish",
    "greyness->grayness",
    "greys->grays",
    "grovelled->groveled",
    "grovelling->groveling",
    "gruelled->grueled",
    "gruelling->grueling",
    "gruellings->gruelings",
    "haemoglobin->hemoglobin",
    "harbour->harbor",
    "harboured->harbored",
    "harbouring->harboring",
    "harbours->harbors",
    "honour->honor",
    "honoured->honored",
    "honouring->honoring",
    "honours->honors",
    "humour->humor",
    "humoured->humored",
    "humouring->humoring",
    "humours->humors",
    "imbed->embed",
    "imbedded->embedded",
    "imbeds->embeds",
    "impanelled->impaneled",
    "impanelling->impaneling",
    "imperilled->imperiled",
    "imperilling->imperiling",
    "initialled->initialed",
    "initialling->initialing",
    "instal->install",
    "instalment->installment",
    "instals->installs",
    "instil->instill",
    "instils->instills",
    "jewelled->jeweled",
    "jeweller->jeweler",
    "jewellers->jewelers",
    "jewelling->jeweling",
    "judgement->judgment",
    "judgemental->judgmental",
    "kennelled->kenneled",
    "kennelling->kenneling",
    "kerbed->curbed",
    "kerbing->curbing",
    "kerbs->curbs",
    "labelled->labeled",
    "labelling->labeling",
    "labour->labor",
    "laboured->labored",
    "labourer->laborer",
    "labourers->laborers",
    "labouring->laboring",
    "labours->labors",
    "lasagnes->lasagnas",
    "learnt->learned",
    "levelled->leveled",
    "leveller->leveler",
    "levellers->levelers",
    "levelling->leveling",
    "libelled->libeled",
    "libeller->libeler",
    "libellers->libelers",
    "libelling->libeling",
    "libellous->libelous",
    "lionise->lionize",
    "liquorice->licorice",
    "lissom->lissome",
    "litre->liter",
    "litres->liters",
    "liveable->livable",
    "localising->localizing",
    "louvres->louvers",
    "loveable->lovable",
    "lustred->lustered",
    "lustres->lusters",
    "marvelled->marveled",
    "marvelling->marveling",
    "maths->math",
    "metre->meter",
    "metres->meters",
    "miaow->meow",
    "miaowed->meowed",
    "miaowing->meowing",
    "miaows->meows",
    "mitred->mitered",
    "mitres->miters",
    "mitring->mitering",
    "modelled->modeled",
    "modeller->modeler",
    "modellers->modelers",
    "modelling->modeling",
    "mollusc->mollusk",
    "molluscs->mollusks",
    "mould->mold",
    "moulded->molded",
    "moulder->molder",
    "mouldered->moldered",
    "mouldering->moldering",
    "moulders->molders",
    "mouldier->moldier",
    "mouldiest->moldiest",
    "moulding->molding",
    "mouldings->moldings",
    "moulds->molds",
    "mouldy->moldy",
    "moult->molt",
    "moulted->molted",
    "moulting->molting",
    "moults->molts",
    "moustache->mustache",
    "moustaches->mustaches",
    "moveable->movable",
    "moveables->movables",
    "nitre->niter",
    "nitres->niters",
    "odour->odor",
    "odours->odors",
    "oesophagus->esophagus",
    "organdie->organdy",
    "panelled->paneled",
    "panelling->paneling",
    "parcelled->parceled",
    "parcelling->parceling",
    "parenthesised->parenthesized",
    "parlour->parlor",
    "parlours->parlors",
    "pedalled->pedaled",
    "pedalling->pedaling",
    "pedlar->peddler",
    "pencilled->penciled",
    "pencilling->penciling",
    "perilled->periled",
    "perilling->periling",
    "philtre->philter",
    "philtres->philters",
    "phoney->phony",
    "phoneys->phonies",
    "plough->plow",
    "ploughed->plowed",
    "ploughing->plowing",
    "ploughman->plowman",
    "ploughs->plows",
    "pommelled->pommeled",
    "pommelling->pommeling",
    "practising->practicing",
    "premiss->premise",
    "premisses->premises",
    "programme->program",
    "programmes->programs",
    "pummelled->pummeled",
    "pummelling->pummeling",
    "pyjamas->pajamas",
    "pyorrhoea->pyorrhea",
    "quarrelled->quarreled",
    "quarrelling->quarreling",
    "racoon->raccoon",
    "racoons->raccoons",
    "rancour->rancor",
    "rancours->rancors",
    "ravelled->raveled",
    "ravelling->raveling",
    "ravellings->ravelings",
    "refuelled->refueled",
    "refuelling->refueling",
    "relabelled->relabeled",
    "relabelling->relabeling",
    "remodelled->remodeled",
    "remodelling->remodeling",
    "revelled->reveled",
    "reveller->reveler",
    "revellers->revelers",
    "revelling->reveling",
    "revellings->revelings",
    "rigour->rigor",
    "rivalled->rivaled",
    "rivalling->rivaling",
    "rouble->ruble",
    "roubles->rubles",
    "rumour->rumor",
    "rumoured->rumored",
    "rumouring->rumoring",
    "rumours->rumors",
    "sabred->sabered",
    "sabring->sabering",
    "saltpetre->saltpeter",
    "saviour->savior",
    "saviours->saviors",
    "savour->savor",
    "savoured->savored",
    "savourier->savorier",
    "savouries->savories",
    "savouriest->savoriest",
    "savouring->savoring",
    "savours->savors",
    "savoury->savory",
    "sceptic->skeptic",
    "sceptics->skeptics",
    "sceptre->scepter",
    "sceptred->sceptered",
    "sceptres->scepters",
    "sceptring->sceptering",
    "shovelled->shoveled",
    "shovelling->shoveling",
    "shrivelled->shriveled",
    "shrivelling->shriveling",
    "signalled->signaled",
    "signaller->signaler",
    "signalling->signaling",
    "skilful->skillful",
    "skilfully->skillfully",
    "slily->slyly",
    "smidgins->smidgens",
    "smoulder->smolder",
    "smouldered->smoldered",
    "smouldering->smoldering",
    "smoulders->smolders",
    "snivelled->sniveled",
    "snivelling->sniveling",
    "sombre->somber",
    "sombrely->somberly",
    "spectres->specters",
    "spelt->spelled",
    "spiralled->spiraled",
    "spiralling->spiraling",
    "spoilt->spoiled",
    "squirrelled->squirreled",
    "squirrelling->squirreling",
    "stencilled->stenciled",
    "stencilling->stenciling",
    "storey->story",
    "storeys->stories",
    "subtotalled->subtotaled",
    "subtotalling->subtotaling",
    "succour->succor",
    "succoured->succored",
    "succouring->succoring",
    "succours->succors",
    "sulphate->sulfate",
    "sulphates->sulfates",
    "sulphide->sulfide",
    "sulphur->sulfur",
    "sulphured->sulfured",
    "sulphuring->sulfuring",
    "swivelled->swiveled",
    "swivelling->swiveling",
    "synched->synced",
    "synching->syncing",
    "synthesise->synthesize",
    "synthesised->synthesized",
    "syphon->siphon",
    "syphoned->siphoned",
    "syphoning->siphoning",
    "syphons->siphons",
    "tasselled->tasseled",
    "tasselling->tasseling",
    "teazel->teasel",
    "teazels->teasels",
    "teazle->teasel",
    "teazles->teasels",
    "theatre->theater",
    "theatres->theaters",
    "theorising->theorizing",
    "thraldom->thralldom",
    "tinselled->tinseled",
    "titbit->tidbit",
    "titbits->tidbits",
    "totalled->totaled",
    "totalling->totaling",
    "towelled->toweled",
    "towelling->toweling",
    "trammelled->trammeled",
    "trammelling->trammeling",
    "tranquillity->tranquility",
    "tranquillize->tranquilize",
    "tranquillized->tranquilized",
    "tranquillizer->tranquilizer",
    "tranquillizing->tranquilizing",
    "trowelled->troweled",
    "trowelling->troweling",
    "tumour->tumor",
    "tumours->tumors",
    "tunnelled->tunneled",
    "tunnelling->tunneling",
    "tyre->tire",
    "tyres->tires",
    "tzar->czar",
    "tzars->czars",
    "unequalled->unequaled",
    "unlabelled->unlabeled",
    "unlearnt->unlearned",
    "unravelled->unraveled",
    "unravelling->unraveling",
    "unrivalled->unrivaled",
    "useable->usable",
    "valour->valor",
    "valours->valors",
    "vapour->vapor",
    "vapoured->vapored",
    "vapouring->vaporing",
    "vapours->vapors",
    "verandah->veranda",
    "verandahs->verandas",
    "victualled->victualed",
    "victualling->victualing",
    "vigour->vigor",
    "vigours->vigors",
    "vitalising->vitalizing",
    "vizor->visor",
    "vizors->visors",
    "waggon->wagon",
    "waggoned->wagoned",
    "waggoners->wagoners",
    "waggoning->wagoning",
    "waggons->wagons",
    "wainscotted->wainscoted",
    "wainscotting->wainscoting",
    "wainscottings->wainscotings",
    "whilst->while",
    "whizz->whiz",
    "wilful->willful",
    "wilfully->willfully",
    "wilfulness->willfulness",
    "woollen->woolen",
    "woollens->woolens",
    "yodelled->yodeled",
    "yodeller->yodeler",
    "yodellers->yodelers",
    "yodelling->yodeling",
    "yoghourts->yogurts",
    "yoghurt->yogurt",
    "yoghurts->yogurts"
  ]
}
```

Run: `npm test && npm run lint`

Expected: every test passes, and lint finds nothing.

- [ ] **Step 3: Commit**

```sh
git add cspell-base.json test/list.test.mjs
git commit -m "feat: refuse 525 more everyday British spellings"
```

Expected: the hook accepts the message.

### Task 3: The README and the notices

**Implements:** DOC-10 to DOC-14, TEST-13

**Test:** `node --test test/readme.test.mjs`

**Files:** `README.md`, `test/readme.test.mjs`

**Interfaces:**
- Consumes: the refusal's text from Task 1, and `must` from `test/helpers.mjs`.
- Produces: nothing a later task uses.

- [ ] **Step 1: Write the failing test**

```js edit path=test/readme.test.mjs
<<<<<<< find
test('the README covers each topic the spec asks of it (DOC-1 to DOC-4, HOOK-3)', () => {
=======
test('the README says what a refusal names, and how to allow a listed word (DOC-10 to DOC-12)', () => {
  assert.ok(README.includes('`colour (use color)`'));
  assert.ok(README.includes('"ignoreWords": ["mould"]'));
  assert.ok(README.includes('use `ignoreWords` (see [Spelling](#spelling))'));
});

test("the packed package's README carries the notices of the British list's data (DOC-13, TEST-13)", () => {
  const folder = mkdtempSync(join(tmpdir(), 'commit-config-pack-'));

  try {
    // Husky off, as in makeConsumer: npm pack runs `prepare` even with --ignore-scripts.
    must('npm', ['pack', '--ignore-scripts', '--silent', '--pack-destination', folder], ROOT, {
      ...process.env,
      HUSKY: '0',
    });

    const tarball = readdirSync(folder).find((name) => {
      return name.endsWith('.tgz');
    });

    must('tar', ['-xf', tarball], folder);

    const packed = readFileSync(join(folder, 'package', 'README.md'), 'utf8');

    for (const piece of [
      'Copyright 2000-2019 by Kevin Atkinson',
      'Copyright 2016 by Benjamin Titze',
      'Copyright 1993, Geoff Kuenning',
      'this permission\nnotice appear in supporting documentation',
      '5. The name of Geoff Kuenning may not be used',
      'EVEN IF ADVISED OF THE POSSIBILITY OF\nSUCH DAMAGE.',
    ]) {
      assert.ok(packed.includes(piece), piece);
    }
  } finally {
    rmSync(folder, { force: true, recursive: true });
  }
});

test('the README covers each topic the spec asks of it (DOC-1 to DOC-4, HOOK-3)', () => {
>>>>>>> replace
<<<<<<< find
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { ROOT } from './helpers.mjs';
=======
// cspell:ignore colour mould Titze Geoff Kuenning
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { must, ROOT } from './helpers.mjs';
>>>>>>> replace
```

Run: `node --test test/readme.test.mjs`

Expected: the two new tests fail.

- [ ] **Step 2: Correct the README and add the notices**

````md edit path=README.md
<<<<<<< find
# @dabay6/commit-config

Shared commit
=======
# @dabay6/commit-config

<!-- cspell:ignore colour mould moulds Geoff Kuenning Titze wordlist -->

Shared commit
>>>>>>> replace
<<<<<<< find
A British spelling is refused, and the
  refusal names the American one. Text
=======
A word on the package's British
  list is refused, and the refusal names the American spelling: `colour (use color)`. Any other word cspell does not
  know, some British spellings among them, is refused by name, with the spelling to use only when cspell prefers one.
  Text
>>>>>>> replace
<<<<<<< find
A word added there passes both in commit messages and in the
repository's own spell check of its files, if it runs one (`cspell --no-progress .`).

=======
A word added there passes both in commit messages and in the
repository's own spell check of its files, if it runs one (`cspell --no-progress .`).

A word on the British list is not allowed that way: cspell refuses it even when the word list holds it. When such a
word is right for the repository, such as a tool's name or a stored value that cannot change, add it to
`ignoreWords` in `cspell.json`, beside the settings above:

```json
"ignoreWords": ["mould"]
```

That allows it in messages and in files, in any case, and in that exact form only: `moulds` needs an entry of its own.

>>>>>>> replace
<<<<<<< find
setup above), and commit that with the change. A British spelling is never added: use the American one the
refusal names.

=======
setup above), and commit that with the change.

When the refusal names an American spelling to use, use it. The word list does not allow a word on the British list;
for one that is right for the repository as it is, use `ignoreWords` (see [Spelling](#spelling)).

>>>>>>> replace
<<<<<<< find
The fix is the spelling the refusal asks for, or, for a word that belongs to the
  repository, its word list.
=======
The fix is the spelling the refusal asks for, or, for a word that belongs to the
  repository, its word list, or `ignoreWords` when the word is on the British list (see [Spelling](#spelling)).
>>>>>>> replace
<<<<<<< find
"@dabay6/commit-config": "1.0.0"
=======
"@dabay6/commit-config": "1.1.0"
>>>>>>> replace
<<<<<<< find
[MIT](LICENSE)
=======
[MIT](LICENSE)

### The British list's data

Most of the British list was selected and changed from VarCon, version 2020.12.07, the spelling-variant data in
[en-wl/wordlist](https://github.com/en-wl/wordlist). VarCon's notices:

```text
Copyright 2000-2019 by Kevin Atkinson

Permission to use, copy, modify, distribute and sell this array, the
associated software, and its documentation for any purpose is hereby
granted without fee, provided that the above copyright notice appears
in all copies and that both that copyright notice and this permission
notice appear in supporting documentation. Kevin Atkinson makes no
representations about the suitability of this array for any
purpose. It is provided "as is" without express or implied warranty.

Copyright 2016 by Benjamin Titze

Permission to use, copy, modify, distribute and sell this array, the
associated software, and its documentation for any purpose is hereby
granted without fee, provided that the above copyright notice appears
in all copies and that both that copyright notice and this permission
notice appear in supporting documentation. Benjamin Titze makes no
representations about the suitability of this array for any
purpose. It is provided "as is" without express or implied warranty.

Since the original words lists come from the Ispell distribution:

Copyright 1993, Geoff Kuenning, Granada Hills, CA
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions
are met:

1. Redistributions of source code must retain the above copyright
   notice, this list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright
   notice, this list of conditions and the following disclaimer in the
   documentation and/or other materials provided with the distribution.
3. All modifications to the source code must be clearly marked as
   such.  Binary redistributions based on modified source code
   must be clearly marked as modified versions in the documentation
   and/or other materials provided with the distribution.
(clause 4 removed with permission from Geoff Kuenning)
5. The name of Geoff Kuenning may not be used to endorse or promote
   products derived from this software without specific prior
   written permission.

THIS SOFTWARE IS PROVIDED BY GEOFF KUENNING AND CONTRIBUTORS ``AS IS'' AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
ARE DISCLAIMED.  IN NO EVENT SHALL GEOFF KUENNING OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS
OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION)
HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT
LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY
OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF
SUCH DAMAGE.
```
>>>>>>> replace
````

Run: `npm test && npm run lint`

Expected: every test passes, and lint finds nothing.

- [ ] **Step 3: Commit**

```sh
git commit -am "docs: say how to allow a listed word and credit the data"
```

Expected: the hook accepts the message.

### Task 4: Live check

**Implements:** REL-11 to REL-13

**Check:** Before the branch is handed over, in a scratch git repository set up as the README says, with the package
installed from this branch's tarball: committing with the message `fix: paint the armour` is refused and the refusal
says `armour (use armor)`; the same message with `armor` commits; and after `"ignoreWords": ["mould"]` is added to its
`cspell.json`, a message with `mould` commits. After the branch is merged, the owner does step 5 of
`docs/go-public-checklist.md` (the trusted publisher on npm, then `NPM_PUBLISH` set to `true`) and only then merges the
1.1.0 release pull request. npm's page for the package then shows 1.1.0 with its provenance, and the same three commits
behave the same with 1.1.0 installed from npm. If 1.1.0 is tagged but not on npm, REL-13 says how to recover. The item is
validated after that second part.
