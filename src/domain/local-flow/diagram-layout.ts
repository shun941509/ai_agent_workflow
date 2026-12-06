import type { Feature, FlowNode } from './types';

export const box = { width: 186, height: 68, gutter: 34, gap: 60, margin: 22 };

// Longest forward path gives branches separate lanes and reunites them at their join.
export function geometry(feature: Feature) {
  const order = new Map(feature.nodes.map((node, index) => [node.id, index]));
  const levels = feature.nodes.map(() => 0);
  const parents = feature.nodes.map(() => 0);
  const children = feature.nodes.map((): number[] => []);
  for (const edge of feature.edges) {
    const from = order.get(edge.from), to = order.get(edge.to);
    if (from === undefined || to === undefined) continue;
    parents[to]++;
    children[from].push(to);
  }
  const queue = parents.flatMap((count, index) => count === 0 ? [index] : []);
  // Visit entry points first. A return to an active ancestor is a loop, so that
  // handoff gets an outside arrow without pushing its destination down a row.
  const visited = new Uint8Array(feature.nodes.length);
  const visitOrder: number[] = [];
  for (const root of [...queue, ...order.values()]) {
    if (visited[root]) continue;
    const stack = [{ node: root, child: 0 }];
    visited[root] = 1;
    while (stack.length) {
      const frame = stack[stack.length - 1];
      const to = children[frame.node][frame.child++];
      if (to === undefined) {
        visited[frame.node] = 2;
        visitOrder.push(frame.node);
        stack.pop();
      } else if (!visited[to]) {
        visited[to] = 1;
        stack.push({ node: to, child: 0 });
      }
    }
  }
  const ranked = new Set<number>();
  for (const from of visitOrder.reverse()) {
    ranked.add(from);
    for (const to of children[from]) {
      if (!ranked.has(to)) levels[to] = Math.max(levels[to], levels[from] + 1);
    }
  }
  // Group disconnected Agent definitions into short rows after the connected workflow.
  // They have no handoff order, and a folder may declare many roles.
  if (feature.kind === 'agents') {
    const attached = new Set(feature.edges.flatMap(edge => [edge.from, edge.to]));
    let level = -1;
    feature.nodes.forEach((node, index) => { if (attached.has(node.id)) level = Math.max(level, levels[index]); });
    let orphan = 0;
    feature.nodes.forEach((node, index) => {
      if (!attached.has(node.id)) levels[index] = level + 1 + Math.floor(orphan++ / 2);
    });
  }
  const rows = new Map<number, FlowNode[]>();
  feature.nodes.forEach((node, index) => {
    const level = levels[index];
    if (!rows.has(level)) rows.set(level, []);
    rows.get(level)!.push(node);
  });
  const lanes = Math.max(1, ...Array.from(rows.values(), row => row.length));
  const innerWidth = lanes * box.width + (lanes - 1) * box.gutter;
  const positions = new Map<string, { x: number; y: number; level: number }>();
  for (const [level, row] of rows) {
    const inset = (lanes - row.length) * (box.width + box.gutter) / 2;
    row.forEach((node, lane) => positions.set(node.id, {
      x: box.margin + inset + lane * (box.width + box.gutter),
      y: box.margin + level * (box.height + box.gap),
      level,
    }));
  }
  const rails: number[] = [];
  const railSpacing = feature.edges.reduce((spacing, edge) => Math.max(spacing, 12 + Math.min(edge.label?.length ?? 0, 16) * 12), 24);
  const pairs = new Map<string, Set<string>>();
  let labelRight = 0;
  const edges = feature.edges.flatMap(edge => {
    const start = positions.get(edge.from), end = positions.get(edge.to);
    if (!start || !end) return [];
    const x = start.x + box.width / 2, y = start.y + box.height;
    const tx = end.x + box.width / 2, ty = end.y;
    const mid = y + box.gap / 2;
    let route = `M ${x} ${y} V ${mid} H ${tx} V ${ty - 3}`;
    const seen = pairs.get(edge.from) ?? new Set<string>();
    const parallel = seen.has(edge.to);
    seen.add(edge.to);
    pairs.set(edge.from, seen);
    let labelX = (x + tx) / 2, labelY = mid - 6;
    let anchor: 'middle' | 'start' = 'middle';
    const label = edge.label;
    if (end.level !== start.level + 1 || parallel) {
      const low = Math.min(start.level, end.level), high = Math.max(start.level, end.level);
      let lane = rails.findIndex(previous => previous < low);
      if (lane === -1) lane = rails.length;
      rails[lane] = high;
      const outer = box.margin + innerWidth + 20 + lane * railSpacing;
      if (end.level <= start.level) {
        // Reverse handoffs and self-loops enter through the side, leaving forward arrows unobscured.
        const sy = start.y + box.height * .68, ey = end.y + box.height * .32;
        route = `M ${start.x + box.width} ${sy} H ${outer} V ${ey} H ${end.x + box.width + 3}`;
        labelY = sy - 6;
      } else {
        route = `M ${x} ${y} V ${y + 15} H ${outer} V ${ty - 17} H ${tx} V ${ty - 3}`;
        labelY = y + 12;
      }
      labelX = outer + 5;
      anchor = 'start';
      if (label) labelRight = Math.max(labelRight, labelX + Math.min(label.length, 16) * 13);
    }
    return [{ edge, route, label, labelX, labelY, anchor }];
  });
  return {
    width: Math.max(innerWidth + box.margin * 2 + (rails.length ? 20 + (rails.length - 1) * railSpacing : 0), labelRight + box.margin),
    height: box.margin * 2 + (Math.max(0, ...levels) + 1) * (box.height + box.gap) - box.gap,
    positions, edges,
  };
}
