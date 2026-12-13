# Anki requests in assistant chat

Glosify's built-in Anki is one collection per user and learning language. Opening
`/Anki` shows the due cards for the current app language straight away. Cards from
quizzes with different translation (source) languages share that collection; each
note stores the source language it came from. The learner chooses which direction
to practice (translation → learning language or the reverse). Each direction is its
own track: separate cards, schedules and statistics, and a
review in one direction never hides the other direction for the day.

The collection is created on demand the first time something is added, from the
Anki page's settings drawer (a whole quiz, optionally with sentences, or individual
words and sentences ticked in a list), the quiz page's "Add to Anki" dialog, or the
assistant. Content added from the page always gets both directions. These Anki
collections are separate from the collections that organize quizzes in the library.
External Anki export/synchronization and collection deletion are not exposed.

The settings list shows the selected quiz's items first, followed by other items
already in Anki, without pagination. Selecting a quiz only previews its items;
items stay unticked until added individually or through Add to Anki. Existing
membership stays ticked. Search is limited to this list, and saves retain the
selected quiz and search.

Within a collection, additions skip an item when another active note has exactly
both the same original text and translation, including across quizzes. Comparison
is case-sensitive and preserves whitespace; either text differing makes a distinct
pair. Browser selections, linked quizzes, and assistant additions share this rule.
Synchronization also suppresses active duplicates caused by edits or older data,
preferring the note with the most reviews and retaining all stored review history.

Study uses 90% desired retention with no daily limit on new cards or due reviews.
Scheduled cards still wait until their due dates. Each language collection supports
up to 10,000 active cards; each practice direction counts separately, so a word
studied in both directions uses two slots. Removing cards frees slots without
deleting review history. Additions that exceed capacity fail atomically, including
whole-quiz links, individual selections, assistant additions and automatic quiz
synchronization. Exact duplicates consume no additional slots. Legacy stored daily
limits are ignored by study and assistant suggestions. Changing direction never
creates a collection.

Examples:

- “Add the first 20 words of this quiz to Anki.”
- “Add these words to Anki, only Polish → English.”
- “Link this quiz so future words and sentences appear in Anki.”
- “How many Anki cards are due?”

“First” means quiz-page creation order, with an ID tie-breaker. The existing
alphabetical default of `list_items` remains compatible; the assistant chooses
`order: created` for ordered selections. It pages through content and sends exact
IDs, up to 100 per addition. If fewer items exist, the assistant reports the
available count. Missing items fail the batch rather than substituting others.

`add_anki_items` and `link_anki_quiz` default to both directions. `collection_id` is
optional: without it the applier uses, or creates, the collection for the quiz's
learning language. A collection created this way is kept on Undo; only the cards and
links the run added are reversed. Existing active cards are counted as already
included without resetting their scheduling. A card that was only quiz-linked gains
direct inclusion, so it remains if the quiz is later unlinked; Undo restores its
previous membership. `manage_anki` can change the timezone, the practiced direction,
quiz links and card membership; it cannot create, rename or delete collections.

The `SimplifyAnki` migration introduced this model. It deletes all existing Anki
collections, notes, cards, links and reviews (the owner chose a fresh start over
merging), drops the collection source language, adds `AnkiNotes.SourceLanguage`,
and enforces one collection per `(UserId, TargetLanguage)`. Down restores the schema
only.

## Tools and persistence

In Anki study, **Again** immediately returns the card to the back of the eligible
stack. If it is the only card left, it appears again straight away. The repeat
survives reloading and remains available regardless of how many cards were studied. Other ratings retain their scheduled intervals. Regular flashcard
quizzes keep their existing behavior.

`list_anki_collections` and `get_anki_collection` provide read-only, owned,
paginated views (at most one collection per learning language). They do not invoke the synchronizing browser read paths.
`add_anki_items` and `link_anki_quiz` return proposed changes; the existing runtime applies them immediately and journals them in the
same transaction. No new HTTP endpoints are required. Learning history adds the
`TrackQuizAttemptItems` migration described below.

Selected items are directly included; adding a selection never creates a quiz
link. Whole-quiz linking is additive: existing directions, exclusions and review
history remain intact, and future quiz content synchronizes through existing
Anki services. Saved tool outputs include collection identity and URL, selected
item count, added card count, already-included count, and preserved exclusions.

Undo reverses source edits and synchronizes their Anki snapshots in sequence,
so later edits made by the same run are not mistaken for user changes. Cards
created indirectly by quiz synchronization are journaled too, allowing a later
whole-run Undo to remove those unreviewed cards before undoing the earlier link.
Undo restores membership without resetting study progress. It compares the
saved semantic state with current state, preserves reviewed/edited cards, and
reports conflicts as kept changes. A whole-quiz link is kept if its affected
cards or link changed later, including new synchronized cards. EF rowversion tokens still enforce write concurrency, but are not part
of the semantic Undo fingerprint: reversing a later change in the same run can
advance a token without changing the meaning of an earlier journal entry.

## Verification

`AssistantAnkiTests` exercises discovery, exact first-20 selection, both
directions, sentences, duplicates, ownership, language compatibility, stale
selection, rollback, restarts, read-only pagination, and conflict-aware Undo.
The opt-in SQL Server test covers chained addition/link Undo with real
rowversion generation.

The browser journey `AssistantAnki_SelectedQuizItemsAppearInAnkiAndUndoRemovesThem`
scripts model completion, writes through the real change applier (creating the
collection on demand), checks the Anki page and uses the production Undo endpoint. It requires the normal
isolated browser host/database configuration described in README. It does not
claim to test a live model's interpretation of the request.

Run the normal .NET suite with `dotnet test Glosify.slnx`. SQL Server and browser
journeys report skips when their explicit test prerequisites are absent.

## Learning assistance and maintenance

Additional requests supported by the language assistant:

- “Add the 20 words I struggled with most this month to Anki.”
- “How did my quiz practice go, and what Anki reviews are coming up?”
- “Make a quiz from my mistakes, with example sentences.”
- “Remove these cards from Anki; stop syncing this quiz.”
- “I have ten minutes. Give me something to practice.”
- “Make a quiz from the first page of this book/transcript and add it to Anki.”

`get_learning_mistakes` ranks existing owned quiz words/sentences in the selected
language by mistakes (quiz incorrect answers plus Anki Again ratings), then mistake
rate, recency and stable IDs. It returns current text, translations, IDs and language
pairs. Quizzes with an empty `TargetLanguage` retain the legacy `Language`
fallback; a populated target language takes precedence. Catalog names, codes, native names and aliases are accepted. Defaults are 30 days and 20 items; windows are bounded to 365 days and pages
to 100 items. Deleted items and unidentifiable legacy results are not selected.
`create_quiz` and `add_items` provide focused quizzes and requested example
sentences; selected Anki additions use the existing items directly.

`get_learning_progress` reports quiz accuracy excluding skips and Anki retention
(non-Again reviews) separately with observation counts and a time window. Empty
history has null rates. An optional collection adds its last-30-day statistics
and 14-day due forecast in the collection timezone. The current due count includes
overdue cards; the forecast shows scheduled dates, not future rescheduling.
All assistant statistics reads are observational and do not synchronize cards.

`prepare_study_session` provides an owned local study link. Automatic selection
prefers due Anki cards, then new cards, then the current quiz (or an owned quiz in
the selected language). The time budget is an estimate at two items per minute,
not a timer. Anki suggestions count the selected practice direction, exclude buried cards, include all new and due review cards without daily caps, and retain due learning/relearning cards. Availability reads share the study service’s eligibility rules and never synchronize cards. Typing and flashcard links
can select exact words; sentence subsets require a focused quiz first.

`remove_anki_cards` and `unlink_anki_quiz` use the chat's approval policy and provide readable summaries.
Removal excludes linked cards from future synchronization. Unlinking leaves
directly included cards active. Both retain card scheduling and review history.
Changes are checked against the proposed state at apply time; Undo also preserves
later edits and reviews. Source deletion prevents restoring an active removed card.

The additive `TrackQuizAttemptItems` migration stores nullable historical item
IDs and skip flags. It does not infer or backfill IDs from old prompt text. New
typing attempts record IDs; new flashcard attempts record per-card ratings and
IDs. Insights normalize sentence GUID formats before grouping, combining typing,
flashcard and Anki history for the same sentence. Legacy aggregate-only attempts still contribute to overall statistics and
are counted separately as unavailable for item-level selection. Apply the
migration through the project's normal deployment process before running this code.

`AssistantLearningTests` covers recorded mistakes, accuracy/retention, ownership,
read-only study links, approval/rejection, stale changes, history-preserving Undo,
and complete book/transcript → quiz → Anki workflows with scripted model calls.
`QuizAttemptServiceTests` covers ID capture and remembered/Again/skip recording.
Scripted tests validate application behavior, not live model selection quality.
