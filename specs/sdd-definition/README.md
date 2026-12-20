# Spec-Driven Development (SDD) for Hybrid Frontier + Local Coding Workflows

> An independent methodology baseline for **planning, specifying, and orchestrating with frontier models** while **executing code changes with smaller/local coding models** (e.g., 7B–32B Qwen2.5-Coder, Qwen3-Coder, Devstral).

---

## 1. What SDD Is (and Levels of SDD)

**Spec-Driven Development (SDD)** replaces ad-hoc conversational prompting (“vibe coding”) with structured, written specifications that define intent, constraints, and acceptance criteria *before* an AI agent edits code.

In her analysis on `martinfowler.com` (*“Understanding Spec-Driven Development: Kiro, spec-kit, and Tessl”*), Thoughtworks Distinguished Engineer **Birgitta Böckeler** classifies SDD into **three levels** based on how long the spec lives and who owns the truth:

| Level | Spec Lifecycle | Role of Code | Maintenance Model | Best Fit |
| :--- | :--- | :--- | :--- | :--- |
| **Spec-first** | Written before coding to guide the immediate task; may be discarded or left stale afterward. | Primary long-term source of truth. | Humans maintain code; specs are per-change scaffolding. | One-off features, experiments, fast iterations. |
| **Spec-anchored** | Preserved in the repository after implementation as living documentation. | Source of truth at runtime; kept aligned with the spec. | Both spec and code are updated together when behavior evolves. | Most production apps, brownfield codebases, hybrid frontier+local teams. |
| **Spec-as-source** | Primary permanent source file; humans edit *only* the spec. | Generated/compiled downstream artifact; humans do not edit it directly. | Regeneration from specs (modern LLM analog of Model-Driven Development). | Experimental; narrow domains with rigid contracts/schemas. |

### How Leading Frameworks Separate Concerns

Despite differing ceremony levels, modern SDD frameworks converge on separating **global rules**, **what/why (requirements)**, **how (design/plan)**, **execution units (tasks)**, and **verification**:

| Framework | Core Artifact Sequence | Primary Philosophy & Trade-off |
| :--- | :--- | :--- |
| **GitHub Spec Kit** (`spec-kit`) | `Constitution` → `Specify` → `Clarify` → `Plan` → `Tasks` → `Implement` (plus optional `checklist` / `analyze` / `converge`) | Structured Markdown pipeline with explicit slash commands and a `/speckit-clarify` ambiguity gate before planning. Can become verbose on trivial tasks. |
| **AWS Kiro** | `.kiro/specs/<feature>/`: `requirements.md` → `design.md` → `tasks.md` (+ steering files & agent hooks) | Treats specs as first-class IDE runtime objects. Uses **EARS** notation (`WHEN ... SHALL ...`) for requirements and supports both *Requirements-First* and *Design-First* flows. |
| **OpenSpec** | `openspec/specs/` (durable) + `openspec/changes/` (per-change proposals, tasks) | Lightweight, tool-agnostic, *spec-anchored* convention built for **brownfield** repos. Low friction, but relies on discipline rather than hard mechanical gates. |
| **Tessl** | Declarative specs, contracts, schemas, and agent skills registry | Pushes toward *spec-as-source* where contracts own generated files. High adoption friction when teams still want to inspect and patch code directly. |
| **BMAD Method** | Multi-persona lifecycle artifacts (PM → Architect → UX → QA → Dev) | Heavyweight *spec-first* process simulating an enterprise team. Catches edge cases and compliance gaps on high-stakes features, but adds heavy ceremony for routine work. |

### Making Requirements Unambiguous: EARS + Truth Tables

For requirements that must drive both implementation and automated checks, **EARS (Easy Approach to Requirements Syntax)** (developed by Alistair Mavin at Rolls-Royce; used heavily in AWS Kiro) eliminates passive, vague prose:

```text
[WHILE <state>] [IF <precondition>] WHEN <trigger>, the <system> SHALL <response>.
```

- `WHILE` / `IF` → **Test Setup / Precondition**
- `WHEN` → **Test Action / Trigger**
- `SHALL` → **Test Assertion / Oracle**

When multiple conditions interact, pair EARS statements with a **truth table** so smaller executors and test generators never guess missing boolean combinations:

| `WHILE` Active | `IF` Premium | `WHEN` Checkout | `SHALL` Response |
| :---: | :---: | :---: | :--- |
| False | False | True | Reject / Standard price |
| False | True | True | Reject / Inactive account error |
| True | False | True | Apply 0% discount |
| True | True | True | Apply 20% discount |

---

## 2. Standard Artifact Hierarchy & Sizing

A healthy SDD repository separates **durable intent** from **ephemeral execution detail**. Note: the *Size / Token Budget* column below represents practical synthesis guidelines designed to keep active per-task prompts lean for 7B–32B local models (not fixed limits mandated by any single framework).

| Artifact | Audience | Durability | What Belongs Here | What Does **NOT** Belong Here | Recommended Size / Budget |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `CONSTITUTION.md` (or repo rules) | Frontier planner, local executor, humans | **Permanent** (rarely changed) | Tech stack & pinned versions, architectural boundaries, allowed/forbidden libraries, naming/style rules, security invariants, standard verification commands. | Feature-specific logic, task checklists, changelogs, tutorial prose, full code examples. | **~400–1,200 tokens** (≤1–2 short pages). Pinned at top of context; keep crisp so every line earns its tokens. |
| `specs/features/*.md` (*Spec: What & Why*) | Humans, frontier planner, verifier | **Permanent** (*spec-anchored*) | User intent, scope & non-goals, EARS behavioral requirements, edge cases, state transitions/truth tables, data/API *contracts* (conceptual), observable acceptance criteria. | Step-by-step edit instructions, file line numbers, full implementation code, transient debugging notes, unverified library guesses. | **~500–2,000 tokens** per feature. Split into smaller feature specs if a doc grows unwieldy or mixes unrelated flows. |
| `plans/*.md` (*Technical Plan: How*) | Frontier planner, reviewer, orchestrator | **Semi-permanent / Ephemeral** (archive or prune after merge) | Architecture choices, verified file tree impact, pre-verified API signatures & imports, data model diffs, risk/migration notes, dependency order, test strategy. | Product rationale already in the spec, multi-hundred-line pasted implementations, full conversation logs. | **~500–2,000 tokens**. Pass *only the relevant excerpt* to a local executor, not the entire plan. |
| `tasks/*.md` (*Atomic Task Cards*) | Local executor, orchestrator | **Ephemeral** (checked off / archived on completion) | Ordered, self-contained micro-tasks targeting **1–2 files each**; exact paths, pre-verified signatures/imports, explicit I/O contract, forbidden changes, exact gate command. | Open-ended goals (*"build auth"*), broad repo exploration, architectural debates, historical error dumps. | **~250–800 tokens per card** (+ target 1–2 files). Total single-task prompt ideally stays compact (e.g., **≤4k–16k tokens** active working set even if the model advertises 128k–256k). |
| `tests/*.md` (or executable test suites / verification checklists) | Verifier, CI, humans, executor (gate) | **Permanent** | Executable assertions mapping 1:1 to EARS requirements and truth tables, regression checks, integration/manual QA checklists, pass/fail criteria. | Implementation internals coupled to private helpers, vague checks like *"works properly"*, LLM self-certification notes. | **Concise matrix** (one row per requirement/edge case) backed by deterministic automated tests where possible. |

---

## 3. Orchestrating Frontier Models + Smaller/Local Coding Models

Aider’s **Architect/Editor mode** demonstrated the value of separating **reasoning** (designing the solution) from **editing** (emitting precise code diffs): decoupling the two lifts accuracy on hard multi-language coding benchmarks by preventing a single model from splitting attention between global architecture and strict patch syntax.

In a hybrid **frontier + local** workflow, this separation extends naturally into three distinct roles:

### Division of Cognitive Labor

| Responsibility | Frontier Planner / Orchestrator | Smaller / Local Executor (7B–32B) | Deterministic Tools / Verifier |
| :--- | :--- | :--- | :--- |
| **Ambiguity resolution & spec drafting** | Primary (asks clarifying questions, writes EARS specs & truth tables) | Never | Schema/lint check on spec template if automated |
| **Repository mapping & architecture** | Primary (reads broad context, verifies real APIs/exports/versions) | Never (narrow file scope only) | AST/symbol search, grep, import graph |
| **Atomic task decomposition** | Primary (slices plan into 1–2 file tasks with dependency order) | Never | Git diff scope check (did edit stay inside allowed files?) |
| **Localized code edits & boilerplate** | Only on escalation | **Primary** (fast, cheap, private, diff-focused) | Formatter (`prettier`, `ruff`) |
| **Unit test authoring (from truth table)** | Defines test cases / contract | Writes test file from explicit matrix | Test runner (`jest`, `pytest`, `vitest`) |
| **Correctness judgment** | Reviews final diff against spec & edge cases | Never self-certifies completion | **Primary gate:** typecheck (`tsc`, `mypy`), lint, unit/integration tests |
| **Persistent failure recovery** | Primary (reads compact error log + diff, re-plans or fixes) | Retries only within tight loop cap (e.g., 1–2 targeted fixes) | Exit code & compiler/test stdout |

### Why Smaller/Local Models Fail or Stall on Monolithic Specs

Empirical research explains why simply handing a full feature spec to a local 7B–32B model (even one with a 128k–256k advertised context window) frequently stalls or degrades:

1. **Context rot & semantic degradation:** Chroma’s July 2025 *Context Rot* report demonstrated that advertised context length is **storage capacity, not effective reasoning length**. When tasks require *semantic association* rather than literal keyword matching, accuracy degrades sharply as input tokens grow. Counterintuitively, coherent, structured text (such as a large nested codebase or sprawling prose spec) creates stronger distractor patterns than random noise.
2. **“Lost in the middle” attention curve:** Transformer attention follows a U-shaped curve—instructions at the very **beginning** and very **end** of the prompt are followed reliably, while constraints buried in the middle of long specs or logs are routinely dropped.
3. **Quantization cliffs:** Local open-weights models are commonly run quantized. While Qwen2.5-Coder and Qwen3-Coder degrade gradually under standard quantization, aggressive compression harms long-context needle retrieval; specialized agentic models like **Devstral** have been noted to exhibit sharp quality cliffs under very aggressive quantization (e.g., below ~2.30 bpw), compounding multi-file reasoning failures.
4. **Interleaved prose + code:** Mixing design rationale, alternative approaches, and partial code snippets inside one long prompt causes smaller models to copy speculative snippets verbatim or lose track of which decisions were finalized.
5. **Multi-file state tracking & unverified APIs:** Holding invariants across 5+ files simultaneously exceeds reliable working memory. When exact signatures/imports are not pre-verified, smaller models confidently hallucinate plausible-sounding methods, options, or endpoints.
6. **Stale history loops:** Carrying failed tool outputs, compiler tracebacks, and aborted edits forward in one long chat anchors the model to broken paths and accelerates drift.

### Practical Rules for Structuring Context & Atomic Tasks

- **1–2 files per atomic task:** Never assign *"implement user auth"* or *"update the whole feature."* Slice until each task modifies 1–2 files with a single clear responsibility.
- **Fresh context per task (“fork-and-flush”):** Start a brand-new session for every atomic task. Use **Git and the filesystem** as persistent memory between tasks—not chat history.
- **Pre-verify API signatures & imports:** Have the frontier planner inspect the actual codebase/types first and paste the exact import paths, function signatures, and relevant type definitions onto the task card.
- **Explicit input/output contracts & acceptance criteria:** State exact behavior for happy path, empty/null inputs, and error cases (ideally linked to a truth table row).
- **Anchor critical rules at the edges:** Place invariant constraints (*"Do not modify files outside X"*, output format, exact gate command) at the **top** (system prompt) and/or **bottom** (final directive) of the prompt—never buried mid-document.
- **Restrict the tool surface & cap turns:** Expose only the minimal tools needed for the task and keep the turn limit short (e.g., 5–10 turns). On repeated failure, feed *only* the compact error output into a clean retry or escalate to the frontier planner.
- **Gate every atomic task deterministically:** Run fast local verification (typecheck, lint, targeted unit test) immediately after every task before advancing.
- **Keep full implementation code out of durable specs:** Durable specs define *behavior and contracts*, not implementation dumps. Only short, verified type/API signatures belong in ephemeral plan/task cards.

---

## 4. Anti-Patterns & Failure Modes in SDD

| Anti-Pattern | What It Looks Like | Why It Fails (Especially in Hybrid Workflows) | Fix |
| :--- | :--- | :--- | :--- |
| **Spec bloat / “review tax”** | Exhaustive multi-file Markdown generated even for minor changes. Böckeler observed current SDD tools can be *"very verbose and tedious to review"* — *"I’d often rather review code than all these markdown files."* | Humans stop reading specs carefully and rubber-stamp flawed assumptions; small models suffer context rot reading them. | Match spec weight to task risk; enforce concise bullets, EARS rules, and tables. |
| **Spec-as-pseudocode / over-engineering** | Specs that narrate every loop, helper, or unnecessary factory pattern line by line (e.g., thousands of lines of spec for a trivial feature). | Duplicates code in a noisier format, locks out simpler idiomatic fixes, and bloats maintenance cost. | Keep specs at behavioral contract level; specify *what* and *invariants*, not internal control flow. |
| **Mixing *what* with *how*** | Durable feature specs filled with file line numbers, migration commands, and current framework glue. | Specs immediately rot after the first refactor; future planners trust stale implementation notes. | Keep *what/why* in `specs/features/*.md`; keep *how* in ephemeral `plans/*.md` and `tasks/*.md`. |
| **Monolithic multi-file handoffs** | Giving a 7B–32B local model an entire feature spec and telling it to *"implement all of it."* | Attention dilution, partial edits, forgotten cross-file updates, mid-run stalls, hallucinated stubs. | Decompose into 1–2 file atomic task cards executed sequentially with fresh context. |
| **Missing atomic checkpoints & gates** | Running 5 tasks in a row and asking the LLM *"Are you done?"* at the end. | Errors compound across tasks; LLM confidence is not correctness. | Run deterministic gates (`tsc`, lint, targeted test) + check diff scope after *every* task; commit or checkpoint on green. |
| **Unverified assumptions** | Specs/plans referencing guessed endpoints, deprecated SDK options, or nonexistent helper exports. | Small executors faithfully build against fiction, wasting loops trying to satisfy impossible contracts. | Frontier planner must inspect real files/schemas/docs before issuing task cards. |
| **Context-window thrashing / stale history** | Reusing one giant chat session across tasks, retries, and debugging logs. | Earlier mistakes pollute attention; model repeats failed approaches and forgets early rules. | Flush context per task; summarize or pass only the latest diff + compact error output on retry. |
| **Waterfall ghost (ceremony mismatch)** | Forcing full multi-persona enterprise SDD ceremony for a 10-line bug fix. | Slows velocity until developers bypass specs completely. | Reserve full spec lifecycle for new features or risky changes; use lightweight task cards for tiny fixes. |

---

## 5. Recommended SDD Workflow Template (Frontier + Local)

```mermaid
flowchart LR
    A["1. Idea / Request"] --> B["2. Spec (Frontier)<br/>What & Why + EARS"]
    B --> C["3. Clarify (Frontier + Human)<br/>Resolve Ambiguities"]
    C --> D["4. Plan (Frontier)<br/>Verify APIs & File Map"]
    D --> E["5. Atomic Tasks (Frontier)<br/>1-2 Files per Card"]
    E --> F["6. Local Executor<br/>Fresh Context + 1 Card"]
    F --> G{"7. Deterministic Gate<br/>Type / Lint / Test / Diff"}
    G -->|Pass & more tasks| E
    G -->|Fail <= retry cap| F
    G -->|Repeated fail| H["Escalate to Frontier<br/>Re-plan or Fix"]
    H --> F
    G -->|All tasks pass| I["8. Independent Verification<br/>& Spec Sync"]
```

### End-to-End Checklist

1. **Frame the Idea & Check Constitution**
   - Read `CONSTITUTION.md` (stack, rules, verification commands).
   - Confirm whether the change warrants a full feature spec (new behavior/contract) or just a compact task card (trivial bug fix).
2. **Draft Feature Spec (`specs/features/<id>.md`)** — *Frontier model*
   - Define user goal, scope, and explicit **non-goals**.
   - Write behavioral requirements in **EARS** form (`[WHILE] [IF] WHEN ... SHALL ...`).
   - Add a **truth table** for any multi-condition rule.
   - Define conceptual data/API contracts and observable acceptance criteria.
3. **Clarify & Approve Gate** — *Frontier model + Human*
   - Frontier model flags ambiguities, missing edge cases, error states, and contradictions.
   - Resolve open questions *before* planning—fixing a line in Markdown is far cheaper than unwinding bad code.
4. **Create Technical Plan (`plans/<id>.md`)** — *Frontier model*
   - Inspect actual repository files, dependencies, types, and existing patterns.
   - **Pre-verify** all imports, function signatures, config keys, and SDK APIs.
   - List exact files to create/modify and define the test/verification strategy.
5. **Decompose into Atomic Task Cards (`tasks/<id>.md`)** — *Frontier model*
   - Slice the plan into dependency-ordered tasks of **1–2 files each**.
   - Give each card explicit allowed files, forbidden edits, I/O contract, pre-verified signatures, and a single fast verification command.
6. **Execute One Atomic Task at a Time** — *Smaller/Local model + Deterministic gate*
   - Spawn a **fresh context** containing only: concise rules, the single Atomic Task Card, and the exact target 1–2 files.
   - Cap turns (e.g., 5–10). Apply edits to disk.
   - Run the deterministic **gate** immediately (`typecheck`, `lint`, targeted test, plus diff-scope check).
   - **If pass:** checkpoint (e.g., commit/stage), mark task done, flush context, move to next card.
   - **If fail (within retry cap, e.g., 1–2 attempts):** pass *only* the compact error output and current file state into a clean retry.
   - **If repeated fail:** **escalate** to the frontier planner with the card, diff, and error output to re-plan, split the task further, or apply the fix.
7. **Independent Verification & Spec Sync** — *Verifier / Frontier model + Human*
   - Run full relevant test suite, typecheck, and build.
   - Audit the full diff against *every* EARS requirement and truth table row (not just unit tests passing).
   - **Spec-anchored sync:** If implementation surfaced a necessary behavior change, update `specs/features/*.md` so it stays accurate; archive or discard ephemeral `tasks/*.md` / `plans/*.md`.

### Ready-to-Use Atomic Task Card Template

```markdown
## Task T-0X: <Imperative single-responsibility title>
- **Depends on:** <T-0(X-1) | none>
- **Allowed files (edit ONLY these):**
  - `path/to/primary-file.ts`
  - `path/to/primary-file.test.ts` (optional; max 2 files total)
- **Read-only reference files:**
  - `path/to/types.ts` (lines X–Y or excerpt below)
- **Requirement refs:** <Spec ID / EARS # / Truth table rows>

### Goal
<1–3 sentences describing the exact single change.>

### Pre-Verified Signatures & Imports
```ts
// Exact verified imports and types from the repo — do not invent new APIs
import { ExampleType } from './types';
export function doThing(input: ExampleType): ResultType
```

### Contract / Edge Cases
- **Happy path:** <exact input -> output>
- **Edge/error case 1:** <exact input -> output>
- **Edge/error case 2:** <exact input -> output>

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not add dependencies, refactor unrelated code, or change public signatures not listed above.

### Verification Gate (must pass before finishing)
- Command: `<fast targeted test / typecheck command>`
- Expected: exit code 0, no new errors.
- Return: short summary of changed files and gate result (≤10 lines).
```

---

## 6. Sources & References

*(Note: URLs below are the exact grounding-redirect links returned by `search_web` during this research session.)*

1. **Birgitta Böckeler / martinfowler.com** — *Understanding Spec-Driven Development: Kiro, spec-kit, and Tessl* (taxonomy of `spec-first`, `spec-anchored`, `spec-as-source`; critique of verbosity and review tax).
   - [martinfowler.com (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGfpvokgOJKi0MuHBi70RwPAaZhgAObQ5iJZJ6gPytPmSFbFdDNDosKFBntDa5VT5dTOoPgeCImUYdezWvkgQSAj-s3lB5hJdkHCbliId4Z8Hrrw18avFFYj7KizE3seHgwXrV5_vys_znkcf9f6hlKV2f4hyGJjM3F)
   - [martinfowler.com — verbosity critique excerpt (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEgjEbXCuSCDpGBaWkofMSlp6hc37w8NlHbdiFbtpr8eASrEX-_w8SYTnE3v3C7CTuFR3V2kfNPTQKH0e9le5Fls_NxXccrY6ID7qBDQSzJqAESvFKsCsozQ2ZPFIZRL-7oOXZaxRqs1vvoa98mKuldXj3150IZhELv)
2. **GitHub Spec Kit** — Official repository and workflow (`Constitution → Specify → Clarify → Plan → Tasks → Implement`).
   - [github.com/github/spec-kit (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGLgfMMw4G84ZKttkP746VM2wwZAg2P_yOCEdyutgwO3csU-bDwc9YEO_fH9OLOOwRaWQUdVIEpQoXCqFG1qmzdWNiz6LbD8OCb_2X-Dm9pigXSkw-der_FgLCvgaZttw-o0xGJkbAhfQ==)
   - [speckit.org (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFHICCPih-sWx5sskZYEZcuWR2vhgM6ELLFOCuz6wGUwydnGsrLABS6NErHMcLXucvC1l5lo15CE8-ToLLd9Gl1MTIqr1J6EUxMXQ==)
3. **AWS Kiro Documentation** — Spec-Driven Development (`requirements.md`, `design.md`, `tasks.md`), Requirements-First vs. Design-First workflows, and EARS syntax.
   - [kiro.dev docs (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGkECgrO5rxQs9TPsHhPvdiehfe4fcddYRseTmKMnA18KHnfy_lYHQdZxm8CHdUhnVAbI884kSaP_OPrMDeLlvGHnV3CrCb-OelIRbmiHOTu8M1)
   - [kiro.dev workflow variants (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGUcbAaTwx2VYBuky4YfQJhUCkd-TiFVdC1dAAQz7xAgnNWQdL_t-uOwJO--hZYhayZWQtuv8U5moxTsmVSVKeDTOpeeP1lkMQA-7C--kEvfhOM6IRYEJOSaAF-ejcyLpgz)
4. **OpenSpec, Tessl & BMAD Comparisons** — Comparative analyses of brownfield minimalism, spec-as-source registries, and heavyweight multi-agent lifecycles.
   - [orgsignals.com (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQErpErDftXPX4tspZn7YgeCl7lz4eX0j8SfQvvaEoBfqjpWph78iW_GUuqw5rmkwe_nPnq98jWsrVheEvf3OK9s9MTWREcur1Ly4dHZ1ye4c4T_OHO-sBxkX6E9hXxcYeHy8KzKlPJ7hmnWy7j4X3-KO8FShDE=)
   - [aicodingpatterns.com (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGaXHv_13RWrZ4uXyJtvQgpqsZI-i9Pu5lVZFP6Eg7vb2UpvIqwHtAv1ow_Adv2U_QmuDgSv0W7ERGO7e8BoqsAb2g33l4NDNSDmy6Yw3hTA5BD9GHhLHX7j0CLiwb0acIAL0r2xmelXYUyUJsTvAn-I3tQFAqnWaq_3IOh)
   - [marmelab.com — SDD tool bake-off & over-engineering critique (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEXD2Wj7TO46BYy_ASImCtbHCGKoDqO9a8Wi3vfsYZ8B-spVDa4r_Z7xRjsclh7sKJdsiDH48uoJnmj1vBbco534ECFIHaym0NBIGtv7R4NbVugAZH3U9phuxfxe1S1JhUDaVm9wdCkkTc1_u4QV8-VIW3sIGEKbYKXBmwoky4cYz3b17Ga1_wUGAOM0XB)
5. **Aider** — *Architect/Editor mode* (separating reasoning and code-editing models on the Polyglot benchmark).
   - [aider.chat — Architect mode (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG1vNPJpkUTaULlmHujBfHdF7QnY0ENqdBslN7j2tU0cdIzC1zW4lcXFL91dFEidqClxfbxvRYkM480FTjtmn5TTyr1cSGVPdexwHtRlspK592mJgydVbBJuaoIWR4aG5dCA==)
   - [aider.chat — Polyglot leaderboard (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFE7YyHBF-72svuhhqg3S-y-tUnOq4RAFV71nMM7bDl9KUvYddzL9t0NTNPcHSA0Q3iHGLYDa-_LsWxydtBrLGaF1853L0eSEi0oXDXyrMKJijALp806mBABi94)
6. **Anthropic Engineering** — *Effective context engineering for AI agents* (context rot, compaction, just-in-time retrieval, sub-agent context isolation).
   - [anthropic.com (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG5ji-57CJznJ_prNCPILAG5_mc5r5QzEwrisM5wEofjUDnwcQTkIcO_cHnWY3VdI31LFS26jrSYdezvzD53AT9xGaw70mDrp-IlsUYFrA4d2Yb8N9EMV9VNb7uuyvjfEV7RPIIaRpLZTkIrMLYdYnm8Aj0_-Jj7OFtCqlVBDsMe5dX38Q=)
7. **Chroma Research** — *Context Rot: How Increasing Input Tokens Impacts LLM Performance* (July 2025; semantic degradation, coherent-text distractors, abstention vs. hallucination).
   - [trychroma.com (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFo7kcUv6jFbNA82zf7LP7LsZ6Lg1NWKRWvKuzxzyRLIwxUjj-g3cukYcAPsMomGBsw6-FnwTUUFcUz0iB9xNvAM9NID8Zv31J7qZtPan6JE8UkVYFzSh9mvc0zMEWvyEIUKcmp)
8. **Devstral Quantization Sensitivity & Local Coding Loops**
   - [byteshape.com — Devstral quantization cliff (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQH5gPOmlfEsn-LyrDVsFbbf3khXkMcSofgbo626bjZwyFe4RtNPoJFLCxKPFv5X_Y_IH0SlMmHgdiC39DV9hDp9uUhcp21Tjxj7AmiJZFuBf1Yq9YNROfjYClivFd32G5VDnkFMrB_Bnl_Hxna91qP1cGhuZSk=)
   - [qsstechnosoft.com — hybrid frontier planner / local executor / verification loop (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFNSuRdOEIySPCg-eePyk90_aX2jDgkhbPb91ALDxlgkcTrZya8nasKzSpOpxNLGEOeXtDeFNix-tvhhvKeUH4VPIHXwfYVfEAepQbCLcmVOtO13393sK1O2tc3PtjgrimTLUlNqADCzkRApi1ipkKB2iT2sDY1QWA9Qpo3BJvT1GDkwzoe9w==)
9. **EARS Notation & Test Oracle Mapping**
   - [alistairmavin.com — EARS (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHTIfvATAIn-NqioX26Nlcb6VJiSl9TWHL9p0FGdVzQHtNdYj58BjB_UJ5HVonMWYcGV4mNWH0ReDmQhJBLHVIriHcB0BCfIKvYiIL9y18LfKUE1iM=)
   - [testmuai.com — EARS to test setup/action/assertion mapping (redirect)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQE-Qb7j4O9A7J0yEcVHXf2CXkNu1o9qNgMSV81FyTylyoOR2K8bZL8K-nK2ahtwp1dwW230WfTvsR5lrZADZjj9QXkiTHplM5_Y5h6snkODxwBvG7gw1o8DQcJk7iqxUeHyK65WKPmoGhQ=)
