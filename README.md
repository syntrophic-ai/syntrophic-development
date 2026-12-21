<!--
provenance:
  source: Phase 3 domain repository seed aligned with syntrophic-ai/syntrophic/profiles/development.md
  claim-status: proposal
  operational-status: specified
  last-reviewed: 2026-12-21
-->

# syntrophic-development

> **One Irreducible Commitment:** Translate biomimetic pull dynamics (`SYN-004`) into **physical settlement and agroforestry corridor specifications, conserved six-capital material balances, and modular data-driven coordination software** — so places grow richer, cooler, and more capable decade after decade.

This repository is an independent domain pillar of the Syntrophic constellation, intersecting upstream with [`syntrophic-ai/syntrophic`](https://github.com/syntrophic-ai/syntrophic) (`01-NUCLEUS.md` through `05-AI-CONSTITUTION.md` and [`profiles/development.md`](https://github.com/syntrophic-ai/syntrophic/blob/main/profiles/development.md)), the flagship [**Syntrophic Nucleus Whitepaper**](https://github.com/syntrophic-ai/syntrophic/blob/main/papers/syntrophic-nucleus-whitepaper.md), and Algedonic Reality Signals [`RS-002`](https://github.com/syntrophic-ai/syntrophic/blob/main/living/reality-signals/RS-002-connector-grounding-and-silence-gate.md) (*Connector Grounding & The Silence Gate*) and [`RS-003`](https://github.com/syntrophic-ai/syntrophic/blob/main/living/reality-signals/RS-003-baja-hospitality-zero-custody-and-biosphere-locks.md) (*Pre-Arrival Biosphere & Neighbourhood Carrying-Capacity Locks*).

## Engineering Status

- **Specifications (`specs/`):** `specified`
- **Reference Kernel (`src/`, `mechanisms/`):** `exercised-method` / `implemented-interface` (pure zero-dependency Node.js ES module kernel verified by two-sided golden and single-defect watched-red tests; not yet deployed on a designated territorial Syntrophic Zone).

## Repository Layout

| Path | Role |
|---|---|
| [`CHARTER.md`](CHARTER.md) | Domain scope, upstream Concept ID bindings (`SYN-*`), intersection seams, and explicit non-goals |
| [`specs/01-corridor-and-succession.md`](specs/01-corridor-and-succession.md) | Staged Scale-Matched Embryogenesis (`SYN-012`), 25-metre agroforestry/water/civic corridors, and capability-vs-mechanism separation (`SYN-008`) |
| [`specs/02-conserved-metabolism.md`](specs/02-conserved-metabolism.md) | Conserved material-balance accounting (`opening + imports + production = use + coupled + exports + sinks + closing + error`), paid maintenance floors, and Six-Capital Vector rules (`SYN-025`) |
| [`specs/03-coordination-mechanisms.md`](specs/03-coordination-mechanisms.md) | Data-driven swappable coordination mechanisms, the Agent Rule (`Seam 1`), the **Silence Gate** (`RS-002`), and pre-arrival carrying-capacity locks (`RS-003`) |
| [`specs/04-context-adaptive-retrofits-and-visual-canon.md`](specs/04-context-adaptive-retrofits-and-visual-canon.md) | Principle-over-template adaptation (Greenfield Succession vs. Brownfield 3-Lane Street Reclamation), **Shielded Syntrophic Streets** (`0.0 m` promenades & cantilevered decks -> `-1.25 m` below-grade *aljibe* cistern moat + Sierra granite crash boulders -> `-0.40 m` bone-dry `2.5 m` cobblestone slalom chicanes & `0.0 m` twin-boulder pedestrian plaza tables), and the Canonical Visual Simulation Protocol (`VIS-NNN`) |
| [`mechanisms/`](mechanisms/pre-arrival-carrying-capacity.v1.json) | Declarative JSON mechanism definitions (`waste-to-resource-coupling.v1`, `successional-stage-readiness.v1`, `pre-arrival-carrying-capacity.v1`, `syntrophic-road-reclamation.v1`) |
| [`src/balance.mjs`](src/balance.mjs) | Pure zero-dependency validator for conserved settlement balances, paid maintenance reserves, and non-aggregable Six-Capital Vectors |
| [`src/mechanism-engine.mjs`](src/mechanism-engine.mjs) | Pure data-driven coordination engine enforcing swappable JSON schemas, the Agent Rule, and the Silence Gate |
| [`test/kernel.test.mjs`](test/kernel.test.mjs) | Two-sided conformance and single-defect watched-red test suite (`node --test`) |
| [`checks/check.sh`](checks/check.sh) | Automated provenance, terminology, zero-dependency, and kernel verification gate |

## Run Verification

Zero `npm install` is required (zero runtime or dev dependencies; runs natively on Node.js $\ge 20$):

```bash
./checks/check.sh
# or run the kernel suite directly:
npm test
```

## Licence

Code in `src/` and `test/` is licensed under [Apache-2.0](LICENSE); prose specifications in `specs/` and `CHARTER.md` are available under CC BY-SA 4.0 for compatibility with [`syntrophic-ai/syntrophic`](https://github.com/syntrophic-ai/syntrophic).
