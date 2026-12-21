/**
 * Data-Driven Swappable Coordination Mechanism & Silence Gate Kernel
 * (Seam 1 Agent Rule, Seam 5 Pure Kernels, RS-002 Silence Gate).
 * Zero runtime dependencies.
 */

export const VALID_ACTOR_KINDS = new Set([
  'human_individual',
  'constituted_organisation',
  'software_ai_participant',
  'stewarded_ecological_entity',
]);

export class MechanismError extends Error {
  constructor(code, message) {
    super(`[${code}] ${message}`);
    this.name = 'MechanismError';
    this.code = code;
  }
}

/**
 * Validates a declarative JSON mechanism definition.
 */
export function validateMechanismSpec(spec) {
  if (!spec || typeof spec !== 'object') {
    throw new MechanismError('INVALID_SPEC', 'Mechanism spec must be an object.');
  }
  if (typeof spec.id !== 'string' || !spec.id.trim()) {
    throw new MechanismError('MISSING_ID', 'Mechanism spec requires non-empty string id.');
  }
  if (!Array.isArray(spec.nodeTypes) || spec.nodeTypes.length < 2) {
    throw new MechanismError('INVALID_NODE_TYPES', 'Mechanism spec requires at least 2 nodeTypes.');
  }
  if (!Array.isArray(spec.relationTypes) || spec.relationTypes.length < 1) {
    throw new MechanismError('INVALID_RELATION_TYPES', 'Mechanism spec requires at least 1 relationType.');
  }
  const gate = spec.silenceGate;
  if (
    !gate ||
    typeof gate.minEvidenceRefs !== 'number' ||
    gate.minEvidenceRefs < 1 ||
    typeof gate.minConfidenceLow !== 'number' ||
    gate.minConfidenceLow <= 0 ||
    gate.minConfidenceLow > 1
  ) {
    throw new MechanismError('INVALID_SILENCE_GATE', 'Mechanism spec requires a valid silenceGate { minEvidenceRefs, minConfidenceLow }.');
  }

  return Object.freeze({
    ...spec,
    nodeTypeSet: new Set(spec.nodeTypes),
    relationTypeSet: new Set(spec.relationTypes),
  });
}

/**
 * Evaluates a graph and candidate couplings under a loaded mechanism spec:
 *  - Validates all graph nodes & edges against the declarative mechanism
 *  - Enforces Seam 1 Agent Rule (distinguishing AI proposals and requiring human ratification)
 *  - Enforces RS-002 Silence Gate (abstaining when evidence or lower-bound confidence is insufficient)
 */
export function evaluateCouplingCandidates(loadedSpec, graph, candidates) {
  const spec = loadedSpec.nodeTypeSet ? loadedSpec : validateMechanismSpec(loadedSpec);

  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.relations)) {
    throw new MechanismError('INVALID_GRAPH', 'Graph must provide nodes[] and relations[].');
  }

  const nodeIds = new Set();
  for (const node of graph.nodes) {
    if (!node.id || !spec.nodeTypeSet.has(node.type)) {
      throw new MechanismError(
        'UNKNOWN_NODE_TYPE',
        `Node "${node?.id}" carries undeclared type "${node?.type}" for mechanism "${spec.id}".`,
      );
    }
    if (node.actor_kind && !VALID_ACTOR_KINDS.has(node.actor_kind)) {
      throw new MechanismError('INVALID_ACTOR_KIND', `Node "${node.id}" has invalid actor_kind "${node.actor_kind}".`);
    }
    nodeIds.add(node.id);
  }

  for (const rel of graph.relations) {
    if (!spec.relationTypeSet.has(rel.type)) {
      throw new MechanismError(
        'UNKNOWN_RELATION_TYPE',
        `Relation "${rel.type}" is not declared in mechanism "${spec.id}".`,
      );
    }
    if (!nodeIds.has(rel.from) || !nodeIds.has(rel.to)) {
      throw new MechanismError('DANGLING_RELATION', `Relation "${rel.type}" references unknown node endpoint.`);
    }
  }

  if (!Array.isArray(candidates)) {
    throw new MechanismError('INVALID_CANDIDATES', 'Candidates must be an array.');
  }

  const surfaced = [];
  const silenced = [];

  for (const candidate of candidates) {
    if (!VALID_ACTOR_KINDS.has(candidate.proposed_by_kind)) {
      throw new MechanismError(
        'AGENT_RULE_VIOLATION',
        `Candidate "${candidate?.id}" must declare valid proposed_by_kind (Seam 1 Agent Rule).`,
      );
    }

    if (
      typeof candidate.confidence_low !== 'number' ||
      typeof candidate.confidence_high !== 'number' ||
      candidate.confidence_low < 0 ||
      candidate.confidence_high > 1 ||
      candidate.confidence_low > candidate.confidence_high
    ) {
      throw new MechanismError(
        'INVALID_CONFIDENCE_RANGE',
        `Candidate "${candidate.id}" must provide a probability range [confidence_low, confidence_high] within [0, 1].`,
      );
    }

    if (
      candidate.proposed_by_kind === 'software_ai_participant' &&
      candidate.auto_execute === true
    ) {
      throw new MechanismError(
        'AI_AUTO_EXECUTION_FORBIDDEN',
        `AI-proposed candidate "${candidate.id}" attempted auto_execute=true; Seam 1 requires human ratification.`,
      );
    }

    const evidenceRefs = Array.isArray(candidate.evidence_node_ids)
      ? candidate.evidence_node_ids.filter((id) => nodeIds.has(id))
      : [];

    const reasons = [];
    if (evidenceRefs.length < spec.silenceGate.minEvidenceRefs) {
      reasons.push(`insufficient_evidence(${evidenceRefs.length}<${spec.silenceGate.minEvidenceRefs})`);
    }
    if (candidate.confidence_low < spec.silenceGate.minConfidenceLow) {
      reasons.push(`below_confidence_floor(${candidate.confidence_low}<${spec.silenceGate.minConfidenceLow})`);
    }

    const evaluated = {
      id: candidate.id,
      proposed_by_kind: candidate.proposed_by_kind,
      requires_human_ratification:
        candidate.proposed_by_kind === 'software_ai_participant' ? true : Boolean(candidate.requires_human_ratification),
      confidence_range: [candidate.confidence_low, candidate.confidence_high],
      verified_evidence_count: evidenceRefs.length,
    };

    if (reasons.length > 0) {
      silenced.push({ ...evaluated, status: 'silenced', silence_reasons: reasons });
    } else {
      surfaced.push({ ...evaluated, status: 'surfaced' });
    }
  }

  return {
    mechanism_id: spec.id,
    surfaced,
    silenced,
  };
}
