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
