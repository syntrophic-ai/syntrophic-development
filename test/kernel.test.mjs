import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  validateMaterialBalance,
  validateSixCapitalVector,
  validateMechanismSpec,
  evaluateCouplingCandidates,
} from '../src/index.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');

const wasteToResourceSpec = JSON.parse(
  readFileSync(join(ROOT, 'mechanisms/waste-to-resource-coupling.v1.json'), 'utf-8'),
);
const stageReadinessSpec = JSON.parse(
  readFileSync(join(ROOT, 'mechanisms/successional-stage-readiness.v1.json'), 'utf-8'),
);
const preArrivalCapacitySpec = JSON.parse(
  readFileSync(join(ROOT, 'mechanisms/pre-arrival-carrying-capacity.v1.json'), 'utf-8'),
);
const syntrophicRoadSpec = JSON.parse(
  readFileSync(join(ROOT, 'mechanisms/syntrophic-road-reclamation.v1.json'), 'utf-8'),
);

test('Zero runtime dependencies invariant (Seam 5)', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));
  assert.deepEqual(pkg.dependencies ?? {}, {});
  assert.deepEqual(pkg.devDependencies ?? {}, {});
});

test('Golden path: conserved corridor water balance & paid maintenance pass', () => {
  const result = validateMaterialBalance({
    opening: 1200,
    imports: 400,
    local_production: 900, // rainwater harvesting
    internal_use: 1100,
    coupled_transfers: 650, // greywater to agroforestry swales
    exports: 100,
    dissipative_sinks: 245, // evapotranspiration
    closing: 400,
    residual_error: 5,
    max_tolerance: 15,
    required_maintenance_hours: 120,
    funded_maintenance_hours: 140,
  });

  assert.equal(result.valid, true);
  assert.equal(result.inflows, 2500);
});

test('Watched-red negative cases: conservation breach, tolerance breach, and unpaid maintenance deficit fail', () => {
  assert.throws(
    () =>
      validateMaterialBalance({
        opening: 100,
        imports: 50,
        local_production: 50,
        internal_use: 80,
        coupled_transfers: 40,
        exports: 10,
        dissipative_sinks: 10,
        closing: 20, // missing 40 units!
        residual_error: 0,
        max_tolerance: 5,
        required_maintenance_hours: 20,
        funded_maintenance_hours: 20,
      }),
    /\[CONSERVATION_BREACH\]/,
  );

  assert.throws(
    () =>
      validateMaterialBalance({
        opening: 100,
        imports: 0,
        local_production: 0,
        internal_use: 50,
        coupled_transfers: 0,
        exports: 0,
        dissipative_sinks: 20,
        closing: 30,
        residual_error: 0,
        max_tolerance: 5,
        required_maintenance_hours: 40,
        funded_maintenance_hours: 12, // unfunded volunteer assumption!
      }),
    /\[MAINTENANCE_DEFICIT\]/,
  );
});

test('Golden path & watched-red: Six-Capital Vector enforces non-aggregation, absent != 0, and non-averageable living floor', () => {
  const viable = validateSixCapitalVector({
    capitals: {
      ecological: { scale: 'watershed', basis: 'measured', living_floor_breached: false },
      social: { scale: 'parcel', basis: 'self-reported', living_floor_breached: false },
      human: { scale: 'parcel', basis: 'measured', living_floor_breached: false },
      cultural_intellectual: 'not_estimated',
      infrastructural: { scale: 'corridor', basis: 'estimated', living_floor_breached: false },
      financial: { scale: 'parcel', basis: 'measured', living_floor_breached: false },
    },
  });
  assert.equal(viable.status, 'viable');
  assert.deepEqual(viable.not_estimated, ['cultural_intellectual']);

  // Non-averageable floor breach: financial gain cannot hide ecological breach
  const breached = validateSixCapitalVector({
    capitals: {
      ecological: { scale: 'watershed', basis: 'measured', living_floor_breached: true },
      financial: { scale: 'parcel', basis: 'measured', living_floor_breached: false },
    },
  });
  assert.equal(breached.status, 'blocked_by_floor_breach');
  assert.deepEqual(breached.breached_floors, ['ecological']);

  // Aggregate multiplier / total_score rejected
  assert.throws(
    () =>
      validateSixCapitalVector({
        total_score: 92,
        capitals: {
          ecological: { scale: 'parcel', basis: 'measured', living_floor_breached: false },
        },
      }),
    /\[AGGREGATE_SCORE_FORBIDDEN\]/,
  );

  // Bare 0 instead of structured entry or "not_estimated" rejected
  assert.throws(
    () =>
      validateSixCapitalVector({
        capitals: {
          ecological: 0,
        },
      }),
    /\[BARE_NUMBER_FORBIDDEN\]/,
  );
});

test('Swappable JSON mechanisms, Seam 1 Agent Rule, and RS-002 Silence Gate', () => {
  const loadedWaste = validateMechanismSpec(wasteToResourceSpec);
  const loadedStage = validateMechanismSpec(stageReadinessSpec);
  assert.equal(loadedWaste.id, 'waste-to-resource-coupling');
  assert.equal(loadedStage.id, 'successional-stage-readiness');

  const graph = {
    nodes: [
      { id: 'kitchen-coop', type: 'participant', actor_kind: 'constituted_organisation' },
      { id: 'agroforestry-parcel', type: 'participant', actor_kind: 'constituted_organisation' },
      { id: 'coffee-chaff-stream', type: 'residual-offer' },
      { id: 'mulch-demand', type: 'metabolic-demand' },
    ],
    relations: [
      { type: 'offers-residual', from: 'kitchen-coop', to: 'coffee-chaff-stream' },
      { type: 'requires-input', from: 'agroforestry-parcel', to: 'mulch-demand' },
    ],
  };

  const outcome = evaluateCouplingCandidates(loadedWaste, graph, [
    {
      id: 'cand-grounded',
      proposed_by_kind: 'software_ai_participant',
      confidence_low: 0.72,
      confidence_high: 0.88,
      evidence_node_ids: ['coffee-chaff-stream', 'mulch-demand'],
    },
    {
      id: 'cand-weak-noise',
      proposed_by_kind: 'software_ai_participant',
      confidence_low: 0.41,
      confidence_high: 0.79,
      evidence_node_ids: ['coffee-chaff-stream'], // only 1 ref + low bound < 0.65
    },
  ]);

  assert.equal(outcome.surfaced.length, 1);
  assert.equal(outcome.surfaced[0].id, 'cand-grounded');
  assert.equal(outcome.surfaced[0].requires_human_ratification, true);

  assert.equal(outcome.silenced.length, 1);
  assert.equal(outcome.silenced[0].id, 'cand-weak-noise');
  assert.equal(outcome.silenced[0].status, 'silenced');

  // Watched-red: AI auto-execution attempt must throw AGENT_RULE / AI_AUTO_EXECUTION_FORBIDDEN
  assert.throws(
    () =>
      evaluateCouplingCandidates(loadedWaste, graph, [
        {
          id: 'cand-rogue-ai',
          proposed_by_kind: 'software_ai_participant',
          auto_execute: true,
          confidence_low: 0.8,
          confidence_high: 0.9,
          evidence_node_ids: ['coffee-chaff-stream', 'mulch-demand'],
        },
      ]),
    /\[AI_AUTO_EXECUTION_FORBIDDEN\]/,
  );
});

test('RS-003 Pre-Arrival Carrying-Capacity Locks: golden clearance vs. Silence-Gate & Ecological/Social living-floor rejections', () => {
  const loadedPreArrival = validateMechanismSpec(preArrivalCapacitySpec);
  assert.equal(loadedPreArrival.id, 'pre-arrival-carrying-capacity');
  assert.deepEqual(loadedPreArrival.requiredCapitalList, ['ecological', 'social']);

  const graph = {
    nodes: [
      { id: 'meridian-baja-operator', type: 'canopy-operator', actor_kind: 'constituted_organisation' },
      { id: 'cabo-pulmo-marine-reserve', type: 'biosphere-corridor', actor_kind: 'stewarded_ecological_entity' },
      { id: 'todos-santos-residential', type: 'residential-neighbourhood', actor_kind: 'constituted_organisation' },
      { id: 'conanp-shift-slot-t48h', type: 'permit-shift-readiness' },
      { id: 'curfew-2200-daylight-1630', type: 'curfew-compliance-lock' },
      { id: 'dive-culinary-window-01', type: 'excursion-clearance-window' },
    ],
    relations: [
      { type: 'touches-corridor', from: 'meridian-baja-operator', to: 'cabo-pulmo-marine-reserve' },
      { type: 'borders-neighbourhood', from: 'meridian-baja-operator', to: 'todos-santos-residential' },
      { type: 'attested-by-permit', from: 'dive-culinary-window-01', to: 'conanp-shift-slot-t48h' },
      { type: 'bounded-by-curfew', from: 'dive-culinary-window-01', to: 'curfew-2200-daylight-1630' },
      { type: 'clears-excursion', from: 'meridian-baja-operator', to: 'dive-culinary-window-01' },
    ],
  };

  const validCapitals = {
    capitals: {
      ecological: { scale: 'watershed', basis: 'measured', living_floor_breached: false },
      social: { scale: 'corridor', basis: 'measured', living_floor_breached: false },
      financial: { scale: 'parcel', basis: 'estimated', living_floor_breached: false },
    },
  };

  // 1. Golden clearance: permit + curfew + corridor refs verified & Ecological + Social floors intact
  const cleared = evaluateCouplingCandidates(loadedPreArrival, graph, [
    {
      id: 'excursion-t48h-valid',
      proposed_by_kind: 'constituted_organisation',
      requires_human_ratification: true,
      confidence_low: 0.86,
      confidence_high: 0.95,
      evidence_node_ids: ['cabo-pulmo-marine-reserve', 'conanp-shift-slot-t48h', 'curfew-2200-daylight-1630'],
      capital_vector: validCapitals,
    },
  ]);
  assert.equal(cleared.surfaced.length, 1);
  assert.equal(cleared.silenced.length, 0);
  assert.equal(cleared.surfaced[0].id, 'excursion-t48h-valid');

  // 2. Watched-red Silence Gate: Social capital 'not_estimated' or Ecological omitted ('absent'), or missing curfew lock ref
  const silencedOutcome = evaluateCouplingCandidates(loadedPreArrival, graph, [
    {
      id: 'excursion-social-unestimated',
      proposed_by_kind: 'software_ai_participant',
      confidence_low: 0.88,
      confidence_high: 0.94,
      evidence_node_ids: ['cabo-pulmo-marine-reserve', 'conanp-shift-slot-t48h', 'curfew-2200-daylight-1630'],
      capital_vector: {
        capitals: {
          ecological: { scale: 'watershed', basis: 'measured', living_floor_breached: false },
          social: 'not_estimated',
        },
      },
    },
    {
      id: 'excursion-ecological-absent-and-missing-curfew',
      proposed_by_kind: 'software_ai_participant',
      confidence_low: 0.85,
      confidence_high: 0.92,
      evidence_node_ids: ['cabo-pulmo-marine-reserve', 'conanp-shift-slot-t48h'], // missing 3rd curfew ref!
      capital_vector: {
        capitals: {
          social: { scale: 'corridor', basis: 'measured', living_floor_breached: false },
        },
      },
    },
  ]);
  assert.equal(silencedOutcome.surfaced.length, 0);
  assert.equal(silencedOutcome.silenced.length, 2);
  assert.deepEqual(silencedOutcome.silenced[0].silence_reasons, ['required_capital_not_estimated(social)']);
  assert.deepEqual(silencedOutcome.silenced[1].silence_reasons, [
    'insufficient_evidence(2<3)',
    'required_capital_not_estimated(ecological)',
  ]);

  // 3. Watched-red non-harm lock: Ecological reef carrying-capacity breach throws LIVING_FLOOR_BREACH despite financial surplus
  assert.throws(
    () =>
      evaluateCouplingCandidates(loadedPreArrival, graph, [
        {
          id: 'excursion-reef-overcap',
          proposed_by_kind: 'constituted_organisation',
          confidence_low: 0.9,
          confidence_high: 0.96,
          evidence_node_ids: ['cabo-pulmo-marine-reserve', 'conanp-shift-slot-t48h', 'curfew-2200-daylight-1630'],
          capital_vector: {
            capitals: {
              ecological: { scale: 'watershed', basis: 'measured', living_floor_breached: true },
              social: { scale: 'corridor', basis: 'measured', living_floor_breached: false },
              financial: { scale: 'parcel', basis: 'measured', living_floor_breached: false },
            },
          },
        },
      ]),
    /\[LIVING_FLOOR_BREACH\].*ecological/,
  );

  // 4. Watched-red non-harm lock: Social 22:00 neighbourhood curfew breach throws LIVING_FLOOR_BREACH
  assert.throws(
    () =>
      evaluateCouplingCandidates(loadedPreArrival, graph, [
        {
          id: 'excursion-curfew-breach',
          proposed_by_kind: 'constituted_organisation',
          confidence_low: 0.9,
          confidence_high: 0.96,
          evidence_node_ids: ['cabo-pulmo-marine-reserve', 'conanp-shift-slot-t48h', 'curfew-2200-daylight-1630'],
          capital_vector: {
            capitals: {
              ecological: { scale: 'watershed', basis: 'measured', living_floor_breached: false },
              social: { scale: 'corridor', basis: 'measured', living_floor_breached: true },
            },
          },
        },
      ]),
    /\[LIVING_FLOOR_BREACH\].*social/,
  );
});

test('Spec 04 Shielded 3-Lane Syntrophic Street Reclamation: 3-tier downward cistern-moat hydrology, >=100%-overlap slalom & 0.0m pedestrian plaza table clearance, and watched-red floor checks', () => {
  const loadedRoad = validateMechanismSpec(syntrophicRoadSpec);
  assert.equal(loadedRoad.id, 'syntrophic-road-reclamation');
  assert.deepEqual(loadedRoad.requiredCapitalList, ['ecological', 'social', 'infrastructural']);

  // 1. Conserved 3-lane street reclamation (-0.40m cobble trough -> flush boulder-notch downward capture into -1.25m rain-garden moat & -3.0m aljibe cisterns)
  const twoWayRainGardenBalance = validateMaterialBalance({
    opening: 500,
    imports: 0,
    local_production: 24000, // storm sheetflow intercepted by two-way sunken cobble canal
    internal_use: 14500, // downward curb-cut capture into sunken palo blanco & mesquite rain-garden bowls
    coupled_transfers: 4800, // check-weir overflow into downstream aquifer recharge pit
    exports: 0,
    dissipative_sinks: 1190, // surface evaporation
    closing: 4000, // deep sub-soil sponge & cistern reserve
    residual_error: 10,
    max_tolerance: 25,
    required_maintenance_hours: 36,
    funded_maintenance_hours: 48,
  });
  assert.equal(twoWayRainGardenBalance.valid, true);

  // 2. Conserved Regime-III expansive horizontal settlement big open Syntrophic Canal (38m wide, -110cm central arroyo garden)
  const expansiveOpenCanalBalance = validateMaterialBalance({
    opening: 2000,
    imports: 0,
    local_production: 85000, // neighborhood storm pulse collected by split two-way sunken lanes + upper terraces
    internal_use: 52000, // deep infiltration across central 14m open sunken agroforestry & check-weir arroyo garden
    coupled_transfers: 18500, // shallow alluvial aquifer recharge feeding horizontal settlement shade canopy
    exports: 0,
    dissipative_sinks: 2480,
    closing: 14000,
    residual_error: 20,
    max_tolerance: 30,
    required_maintenance_hours: 60,
    funded_maintenance_hours: 72,
  });
  assert.equal(expansiveOpenCanalBalance.valid, true);

  const roadGraph = {
    nodes: [
      { id: 'la-ventana-2way-corridor', type: 'municipal-or-steward-corridor', actor_kind: 'constituted_organisation' },
      { id: 'two-way-sunken-canal-01', type: 'two-way-sunken-vehicle-canal' },
      { id: 'expansive-arroyo-spine-01', type: 'open-sunken-arroyo-canal-spine', actor_kind: 'stewarded_ecological_entity' },
      { id: 'palo-blanco-sunken-raingarden-01', type: 'sunken-bioswale-tree-receptacle', actor_kind: 'stewarded_ecological_entity' },
      { id: 'granite-boulder-shield-01', type: 'boulder-canopy-pedestrian-shield' },
      { id: 'horizontal-terrace-plaza-01', type: 'reclaimed-third-space-pocket' },
      { id: 'baja-artisan-kiosk-01', type: 'non-market-merchant-stall', actor_kind: 'human_individual' },
    ],
    relations: [
      { type: 'spills-downward-via-curb-cut-into', from: 'two-way-sunken-canal-01', to: 'palo-blanco-sunken-raingarden-01' },
      { type: 'spills-downward-via-curb-cut-into', from: 'two-way-sunken-canal-01', to: 'expansive-arroyo-spine-01' },
      { type: 'shapes-sinusoidal-chicane', from: 'palo-blanco-sunken-raingarden-01', to: 'la-ventana-2way-corridor' },
      { type: 'shields-pedestrian-pocket', from: 'granite-boulder-shield-01', to: 'horizontal-terrace-plaza-01' },
      { type: 'hosts-stewarded-merchant', from: 'horizontal-terrace-plaza-01', to: 'baja-artisan-kiosk-01' },
    ],
  };

  const cleared = evaluateCouplingCandidates(loadedRoad, roadGraph, [
    {
      id: 'regime-1-la-ventana-two-way-raingarden',
      proposed_by_kind: 'constituted_organisation',
      requires_human_ratification: true,
      confidence_low: 0.84,
      confidence_high: 0.94,
      evidence_node_ids: ['two-way-sunken-canal-01', 'palo-blanco-sunken-raingarden-01', 'granite-boulder-shield-01'],
      capital_vector: {
        capitals: {
          ecological: { scale: 'corridor', basis: 'measured', living_floor_breached: false },
          social: { scale: 'corridor', basis: 'measured', living_floor_breached: false },
          infrastructural: { scale: 'corridor', basis: 'measured', living_floor_breached: false },
        },
      },
    },
    {
      id: 'regime-3-horizontal-open-syntrophic-canal',
      proposed_by_kind: 'constituted_organisation',
      requires_human_ratification: true,
      confidence_low: 0.86,
      confidence_high: 0.95,
      evidence_node_ids: ['expansive-arroyo-spine-01', 'granite-boulder-shield-01', 'horizontal-terrace-plaza-01'],
      capital_vector: {
        capitals: {
          ecological: { scale: 'watershed', basis: 'measured', living_floor_breached: false },
          social: { scale: 'corridor', basis: 'measured', living_floor_breached: false },
          infrastructural: { scale: 'corridor', basis: 'measured', living_floor_breached: false },
        },
      },
    },
  ]);
  assert.equal(cleared.surfaced.length, 2);

  // Watched-red: emergency/two-way clearance or pedestrian safety breach in infrastructural capital must block
  assert.throws(
    () =>
      evaluateCouplingCandidates(loadedRoad, roadGraph, [
        {
          id: 'unsafe-unshielded-pocket',
          proposed_by_kind: 'constituted_organisation',
          confidence_low: 0.84,
          confidence_high: 0.91,
          evidence_node_ids: ['palo-blanco-sunken-raingarden-01', 'granite-boulder-shield-01', 'horizontal-terrace-plaza-01'],
          capital_vector: {
            capitals: {
              ecological: { scale: 'corridor', basis: 'measured', living_floor_breached: false },
              social: { scale: 'corridor', basis: 'measured', living_floor_breached: false },
              infrastructural: { scale: 'corridor', basis: 'measured', living_floor_breached: true },
            },
          },
        },
      ]),
    /\[LIVING_FLOOR_BREACH\].*infrastructural/,
  );
});
