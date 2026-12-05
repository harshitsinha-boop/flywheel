# Components map

```mermaid
flowchart TD
  layout[app/layout.tsx] --> Shell[AppShell<br/>sidebar · header · currency toggle · tour]
  Shell --> Cur[CurrencyProvider<br/>BRL→INR via /api/fx]
  Shell --> Toast[ToastProvider<br/>send toasts]
  subgraph Pages
    Home[/ Home/] --> Hero[Hero + eval headline numbers]
    Funnel[/funnel/] --> Chart[ChartCard]
    Leads[/leads/] --> DT[DataTable] --> Why[WhyPanel]
    Leads --> SP[SendPanel]
    Partners[/partners/ Kanban/] --> P360[Partner 360 offcanvas] --> SP
    Seq[/sequences/] --> DT
    Reps[/reps/] --> DT
    Econ[/economics/] --> Chart
    Rev[/review/]
    Auto[/automations/] --> Outbox
    How[/how-it-works/] --> Mermaid[MermaidDiagram]
    How --> IC[IntegrationsCard]
    Ev[/evals/] --> EvalsT[EvalsTable]
  end
  SP --> D1[/api/outreach/draft/] --> Tasks[lib/tasks.ts<br/>outreach · coach · weekly_review]
  Tasks --> AI[lib/ai.ts] --> Cache[(llm_cache)]
  AI --> Fx[fixtures/ai/*.json]
  AI --> Gem[Gemini]
  SP --> S1[/api/outreach/send/] --> Gate[lib/gate.ts passcode] --> Out[lib/outreach.ts<br/>content guard]
  Out --> WA[whatsapp.ts] & EM[email.ts]
  WA & EM --> OB[(outbox + touches + sequences)]
  Pages --> Q[lib/flywheel.ts queries] --> DB[(lib/db.ts → PGlite | Neon)]
  Jobs[lib/app-jobs.ts<br/>daily-partner-rescue · weekly-review] --> Q & Tasks & N[notify.ts]
  Cron[/api/cron/job/] --> Jobs
```

| Piece | File |
|---|---|
| Offline models, routing, sentiment | `pipeline/flywheel_prep.py`, `pipeline/sentiment_score.py` |
| Tables | `db/migrations/002_flywheel.sql`, loaded from `data/processed/*.csv` |
| AI tasks + fixtures | `lib/tasks.ts`, `fixtures/ai/` (`pipeline/make_fixtures.py` for mock data) |
| Send path | `lib/outreach.ts`, `lib/gate.ts`, `lib/integrations/*` (from the starter, unchanged) |
| Guarded agent (red-team target) | `lib/agent.ts`, `evals/promptfoo/` |
| Evals | `evals/run.ts` → `evals/REPORT.md` + `/evals` |
