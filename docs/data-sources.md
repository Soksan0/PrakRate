# Data sources & compliance notes

| Source | Status | Used for | Notes |
|---|---|---|---|
| Seed generator (`core/adapters/seed.py`) | Active | All provider quotes, NBC-style reference | Simulated. Labelled DEMO everywhere in the UI. |
| Frankfurter (api.frankfurter.dev, ECB data) | Active | Mid-market USD↔THB/SGD/EUR | Reference only. No KHR or VND coverage. |
| ABA, Canadia, Wing, ACLEDA, KB Prasac, FTB, CIMB websites | Stub, disabled | Future provider quotes | Need terms-of-use review / permission before enabling. |
| Ly Hour, EMC, independent changers | Not contacted | Future provider quotes | Direct submission or partnership needed. |
| NBC official exchange rate | Not integrated | Reference | Confirm availability and reuse terms of NBC's published rate before integrating. |

## Demo scenarios built into the seed

- **ACLEDA**: stale (9 h), shown dimmed but still ranked.
- **Demo Changer – Russian Market**: expired (30 h), excluded from the ranking.
- **KB Prasac**: indicative only, excluded from the ranking.
- **Demo Changer – Riverside**: community-reported, 12 h validity.
- Transfer quotes: USD 1 flat fee with a USD 50 minimum, or a 0.1 % fee on other pairs.

Branch coordinates are approximate neighbourhood centres, not surveyed addresses. Names
of real institutions are used only to plan the target coverage, and their rates are fictional.

## Open questions (to validate before public launch)

- NBC requirements for publishing or comparing third-party exchange rates.
- Permission to collect and republish each provider's rates.
- Consumer-protection rules on rate representations and advertising disclosures.
- Before going public, consider removing real institution names until permission is obtained.
