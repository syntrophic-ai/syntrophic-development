<!--
provenance:
  source: distilled from SETTLEMENT-METABOLISM-DOSSIER & SYN-025 Six-Capital Vector law
  claim-status: proposal
  operational-status: specified
  last-reviewed: 2026-12-20
-->

# 02 — Conserved Material Balances & Six-Capital Vector Accounting

## 1. Conserved Physical Stock-Flow Law (`Seam 3`)

To prevent double-counting internal recycling as miraculous free creation (`04-REALITY-LAW.md`), every tracked physical resource stream (water in $\text{m}^3$, organic biomass in $\text{kg}$, electrical energy in $\text{kWh}$) across a defined boundary and period MUST satisfy strict conservation:

$$\text{opening} + \text{imports} + \text{local\_production} = \text{internal\_use} + \text{coupled\_transfers} + \text{exports} + \text{dissipative\_sinks} + \text{closing} + \varepsilon$$

Where:
- $|\varepsilon|$ (`residual_error`) must not exceed the declared measurement tolerance (`max_tolerance`) for that sensor or audit method.
- `coupled_transfers` record syntrophic waste-to-resource handoffs (`SYN-006`, `SYN-023`) explicitly so downstream consumption of an upstream residual is auditable without hiding thermodynamic losses (`dissipative_sinks`).
- Four nested boundaries stay distinct: *(1) Site parcel*, *(2) Shared watershed/aquifer*, *(3) Regional trade boundary*, and *(4) Displaced upstream/downstream impact*.

## 2. Paid Maintenance Floor

Living corridors, wetlands, agroforestry rows, and cooperative buildings decay when designs assume inexhaustible unpaid volunteer labor. Every operational period record MUST declare:

- `required_maintenance_hours` (estimated or measured recurring upkeep), and
- `funded_maintenance_hours` (compensated or contractually stewarded hours backed by budget).

Any period plan with `funded_maintenance_hours < required_maintenance_hours` fails validation (`MAINTENANCE_DEFICIT`) unless an explicit temporary risk-waiver and remediation schedule are attached.

## 3. Non-Aggregable Six-Capital Vector (`SYN-025`)

Every stage assessment exchanges the canonical **Six-Capital Vector**:
`ecological`, `social`, `human`, `cultural_intellectual`, `infrastructural`, `financial`.

Four structural invariants are enforced mechanically in [`src/balance.mjs`](../src/balance.mjs):

1. **Never Aggregated:** Any payload carrying a single collapsed `total_score` or `multiplier` is rejected (`AGGREGATE_SCORE_FORBIDDEN`).
2. **Absent $\ne$ Zero:** Unassessed capitals must be omitted or marked `"not_estimated"` — never silently defaulted to `0`.
3. **Scale & Epistemic Basis Required:** Every assessed capital entry must declare `scale` (`parcel | corridor | district | watershed | bioregion`), `basis` (`measured | estimated | self-reported | modelled`), and `living_floor_breached` (`boolean`).
4. **Non-Averageable Harm Floor:** If any capital reports `living_floor_breached: true`, overall viability is `blocked_by_floor_breach` regardless of surplus in `financial` or any other dimension.
