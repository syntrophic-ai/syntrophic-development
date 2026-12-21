/**
 * Conserved Material Balance & Six-Capital Vector Kernel (Seam 3, SYN-025).
 * Zero runtime dependencies.
 */

export const CANONICAL_CAPITALS = Object.freeze([
  'ecological',
  'social',
  'human',
  'cultural_intellectual',
  'infrastructural',
  'financial',
]);

export const VALID_SCALES = new Set([
  'parcel',
  'corridor',
  'district',
  'watershed',
  'bioregion',
]);

export const VALID_BASES = new Set([
  'measured',
  'estimated',
  'self-reported',
  'modelled',
]);

export class BalanceViolationError extends Error {
  constructor(code, message) {
    super(`[${code}] ${message}`);
    this.name = 'BalanceViolationError';
    this.code = code;
  }
}

/**
 * Validates strict physical stock-flow conservation and paid maintenance coverage.
 */
export function validateMaterialBalance(record) {
  if (!record || typeof record !== 'object') {
    throw new BalanceViolationError('INVALID_RECORD', 'Material balance record must be an object.');
  }

  const requiredNums = [
    'opening',
    'imports',
    'local_production',
    'internal_use',
    'coupled_transfers',
    'exports',
    'dissipative_sinks',
    'closing',
    'residual_error',
    'max_tolerance',
    'required_maintenance_hours',
    'funded_maintenance_hours',
  ];

  for (const field of requiredNums) {
    if (typeof record[field] !== 'number' || Number.isNaN(record[field])) {
      throw new BalanceViolationError('MISSING_NUMERIC_FIELD', `Field "${field}" must be a finite number.`);
    }
  }

  const nonNegativeFields = [
    'opening',
    'imports',
    'local_production',
    'internal_use',
    'coupled_transfers',
    'exports',
    'dissipative_sinks',
    'closing',
    'max_tolerance',
    'required_maintenance_hours',
    'funded_maintenance_hours',
  ];
  for (const field of nonNegativeFields) {
    if (record[field] < 0) {
      throw new BalanceViolationError('NEGATIVE_STOCK_OR_FLOW', `Field "${field}" cannot be negative (${record[field]}).`);
    }
  }

  const inflows = record.opening + record.imports + record.local_production;
  const outflows =
    record.internal_use +
    record.coupled_transfers +
    record.exports +
    record.dissipative_sinks +
    record.closing +
    record.residual_error;

  const imbalance = Math.abs(inflows - outflows);
  if (imbalance > 1e-6) {
    throw new BalanceViolationError(
      'CONSERVATION_BREACH',
      `Inflows (${inflows}) != Outflows (${outflows}); unaccounted delta = ${imbalance}.`,
    );
  }

  if (Math.abs(record.residual_error) > record.max_tolerance) {
    throw new BalanceViolationError(
      'TOLERANCE_EXCEEDED',
      `|residual_error| (${Math.abs(record.residual_error)}) exceeds max_tolerance (${record.max_tolerance}).`,
    );
  }

  if (record.funded_maintenance_hours < record.required_maintenance_hours && !record.maintenance_waiver_reason) {
    throw new BalanceViolationError(
      'MAINTENANCE_DEFICIT',
      `funded_maintenance_hours (${record.funded_maintenance_hours}) < required_maintenance_hours (${record.required_maintenance_hours}) without an explicit waiver.`,
    );
  }

  return {
    valid: true,
    inflows,
    outflows,
    coupled_share: inflows > 0 ? record.coupled_transfers / inflows : 0,
  };
}

/**
 * Validates a Six-Capital Vector (SYN-025) enforcing:
 *  - No aggregate score or multiplier fields
 *  - Absent != 0 (unassessed dimensions omitted or explicitly "not_estimated")
 *  - Mandatory scale + epistemic basis on every assessed entry
 *  - Non-averageable living-floor harm detection
 */
export function validateSixCapitalVector(vectorPayload) {
  if (!vectorPayload || typeof vectorPayload !== 'object') {
    throw new BalanceViolationError('INVALID_VECTOR', 'Six-capital payload must be an object.');
  }

  const forbiddenKeys = ['total_score', 'aggregate_value', 'multiplier', 'network_value'];
  for (const forbidden of forbiddenKeys) {
    if (forbidden in vectorPayload) {
      throw new BalanceViolationError(
        'AGGREGATE_SCORE_FORBIDDEN',
        `Forbidden scalar aggregation key "${forbidden}" violates SYN-025.`,
      );
    }
  }

  const capitals = vectorPayload.capitals;
  if (!capitals || typeof capitals !== 'object') {
    throw new BalanceViolationError('MISSING_CAPITALS_MAP', 'Payload must include a "capitals" object.');
  }

  for (const key of Object.keys(capitals)) {
    if (!CANONICAL_CAPITALS.includes(key)) {
      throw new BalanceViolationError('UNKNOWN_CAPITAL_DIMENSION', `Unknown capital "${key}".`);
    }
  }

  const assessed = [];
  const notEstimated = [];
  const breachedFloors = [];

  for (const cap of CANONICAL_CAPITALS) {
    if (!(cap in capitals) || capitals[cap] === 'not_estimated') {
      notEstimated.push(cap);
      continue;
    }

    const entry = capitals[cap];
    if (typeof entry === 'number') {
      throw new BalanceViolationError(
        'BARE_NUMBER_FORBIDDEN',
        `Capital "${cap}" cannot be a bare number (${entry}); declare { scale, basis, living_floor_breached } so absent is never confused with 0.`,
      );
    }

    if (!entry || typeof entry !== 'object') {
      throw new BalanceViolationError('INVALID_CAPITAL_ENTRY', `Capital "${cap}" must be an object or "not_estimated".`);
    }

    if (!VALID_SCALES.has(entry.scale)) {
      throw new BalanceViolationError('INVALID_SCALE', `Capital "${cap}" has invalid scale "${entry.scale}".`);
    }

    if (!VALID_BASES.has(entry.basis)) {
      throw new BalanceViolationError('INVALID_BASIS', `Capital "${cap}" has invalid epistemic basis "${entry.basis}".`);
    }

    if (typeof entry.living_floor_breached !== 'boolean') {
      throw new BalanceViolationError(
        'MISSING_FLOOR_FLAG',
        `Capital "${cap}" must explicitly declare boolean living_floor_breached.`,
      );
    }

    assessed.push(cap);
    if (entry.living_floor_breached) {
      breachedFloors.push(cap);
    }
  }

  if (assessed.length === 0) {
    throw new BalanceViolationError('EMPTY_ASSESSMENT', 'At least one capital dimension must be assessed.');
  }

  return {
    valid: true,
    status: breachedFloors.length > 0 ? 'blocked_by_floor_breach' : 'viable',
    assessed,
    not_estimated: notEstimated,
    breached_floors: breachedFloors,
  };
}
