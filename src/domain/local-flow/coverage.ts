import type { Analysis, SourceFile } from './types';

type Coverage = 'none' | 'partial' | 'complete';

// Coverage describes the evidence returned by the static pass, not whether every
// possible runtime path is known. A role definition on its own establishes no order.
export function classifyFlowCoverage(analysis: Analysis, files: SourceFile[]): Coverage {
  const workflows = analysis.features.filter(flow => flow.kind === 'workflow' && flow.edges.length > 0);
  const roles = analysis.features.filter(flow => flow.kind === 'agents');
  if (!workflows.length) return roles.some(flow => flow.edges.length > 0) ? 'partial' : 'none';
  if (analysis.warnings.length) return 'partial';

  const covered = new Map<string, Set<number>>();
  for (const flow of workflows) {
    const connected = new Set(flow.edges.flatMap(edge => [edge.from, edge.to]));
    for (const node of flow.nodes) {
      if (node.kind === 'dynamic' || !connected.has(node.id)) return 'partial';
      for (const place of [node, node.definition]) {
        if (!place) continue;
        if (!covered.has(place.path)) covered.set(place.path, new Set());
        covered.get(place.path)!.add(place.line);
      }
    }
    for (const edge of flow.edges) {
      if (edge.path && !covered.has(edge.path)) covered.set(edge.path, new Set());
    }
  }
  if (roles.some(flow => flow.nodes.some(node => node.kind === 'agent' && !covered.get(node.path)?.has(node.line)))) return 'partial';

  // An unrepresented dispatcher in another module may be a second entry point.
  // Ordinary utility files alone are not evidence that part of the graph is missing.
  const orchestration = /\b(?:dispatch(?:er)?|handoffs?|supervisor|orchestrat(?:e|or)|\w*Agent|\w+_agent)\b/i;
  return files.some(file => !covered.has(file.path) && !/\.md$/i.test(file.path) && orchestration.test(file.text))
    ? 'partial' : 'complete';
}
