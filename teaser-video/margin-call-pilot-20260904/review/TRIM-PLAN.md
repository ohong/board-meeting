# Dialogue-safe trim plan

These are source-time windows. They preserve natural speed and add about 0.1–0.3 seconds around speech where the source permits. They do not alter the source files.

| Clip | Recommended source window | Reason |
| --- | ---: | --- |
| `h3-doors-02` | `0.00–3.50` | Use the new 3.5-second doors clip when available. |
| `h3-chair-01` | `0.00–5.80` | `Please sit down.` is 0.00–1.30; retains the planned sit and a short hold. |
| `h3-welcome-01` | `0.60–13.58` | Speech is 0.82–13.28; full line remains, with 0.22s head and 0.30s tail. |
| `h3-report-01` | `0.00–4.70` | `printout` ends at 4.46; cut at 4.70 before the added phrase begins at 5.06. Exact word-end cut is 4.46. |
| `h3-interruption-01` | `0.60–11.40` | Speech is 0.80–11.14; full line remains, with 0.20s head and 0.26s tail. |
| `h3-analyst-01` | `0.00–4.85` | Turns are 0.00–1.88 and 3.94–4.58; retains 0.27s tail. |
| `h3-simple-01` | `0.25–9.95` | Speech is 0.50–9.68; full line remains, with 0.25s head and 0.27s tail. |
| `h3-closing-01` | `0.30–5.20` | Speech is 0.56–4.90; full line remains, with 0.26s head and 0.30s tail. |

The windows total approximately **57.23 seconds**, including 3.50 seconds for doors and 5.80 seconds for chair, before transitions. The welcome line still finishes later than its requested internal target; meeting that target would require changing the line or compressing speech.
