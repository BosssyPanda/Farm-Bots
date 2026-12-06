# IB syllabus sources

Provenance for the IB Diploma Programme Computer Science codes that Farm Bots covers. The codes list itself will live in `content/ib/syllabus.ts`, created in a later milestone (it is first needed by `coverage:ib --island home-farm` at M2 step 12; who creates it is an open question, [STYLE.md](../../docs/content/STYLE.md) §11 Q8). This file records where the codes come from and how they may change. Coverage map: [AGENTS.md](../../AGENTS.md) §3.

## The guide

| Fact | Value |
|---|---|
| Subject | IB Diploma Programme Computer Science |
| First teaching | August 2025 |
| First assessment | May 2027 |
| Programming language | Java or Python (Farm Bots uses Java 17) |
| Pseudocode | No IB pseudocode on Paper 2 |
| Understandings in the guide | 116 |
| In scope for Farm Bots | 77: 44 SL+HL and 33 HL-only (every programming-related understanding, plus the Theme A extras below) |
| Out of scope | 39 pure-theory understandings (e.g. hardware, networks, ethics) |

Theme A extras in scope (user ruling 2026-12-06): binary/hex + logic gates (A1.2), SQL (A3.1-A3.3), ML algorithms HL (A4.2-A4.3), systems algorithms (A1.1.8, A1.3.3, A1.3.6-7, A2.4.2-4).

## Official guide

The official guide PDF returned HTTP 403 when the plan was researched. On 2026-12-06 the user approved using two cross-checked transcriptions instead (plan Decisions, "Syllabus source").

## Transcriptions used

| # | Source (page title) | URL | Accessed | Loaded | Observed (short identifiers only) |
|---|---|---|---|---|---|
| 1 | pbaumgarten.com: "Syllabus Text — IB Computer Science" | https://pbaumgarten.com/course/1/topic/12/doc/2 | 2026-12-06 | Yes | Lists understanding codes (e.g. A1.1.1, A2.1.3, B3.1.1); states first teaching 2025 and first assessment 2027; states no total count |
| 2 | Computer Science Café: "IB Computer Science \| Computer Science Café" | https://www.computersciencecafe.com/ib.html | 2026-12-06 | Yes | Lists codes (e.g. A1.1.1, B2.4.3, B3.1.2); says the new syllabus is first examined in 2027 |

Access check: one read-only fetch per URL on 2026-12-06, when this file was written. The total of 116 and the 77-code scope come from the plan's cross-check of both transcriptions; that check did not recount them.

## Policy

1. Every code in `content/ib/syllabus.ts` carries its subskills and ≥ 2 sources (these transcriptions, or the official guide once it is available).
2. `content/ib/syllabus.ts` changes only through a reviewed PR, never by direct commit and never by a content agent on its own.
3. The IB reviewer checks content against each code's statement and both sources ([docs/agents/ib-reviewer.md](../../docs/agents/ib-reviewer.md)); the layer-3 curriculum audit checks every code against the transcriptions ([AGENTS.md](../../AGENTS.md) §9).
4. Describe codes in our own words. Quote nothing from the sources beyond short identifiers (codes, titles).
5. If the official guide becomes reachable, propose one reviewed PR that cross-checks all 116 understandings against it, and record the result below. That PR needs the user's go-ahead.

## Change log

| Date | Change | Approved by |
|---|---|---|
| 2026-12-06 | File created; the two transcriptions approved as sources because the official PDF returned 403 | User (plan Decisions, "Syllabus source") |
