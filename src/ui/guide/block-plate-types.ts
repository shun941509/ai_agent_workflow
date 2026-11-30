export type BlockDrawing = {
  title: string;
  nodes: [string, string, string, string];
} & (
  | { kind: 'team'; members: [string, string] }
  | { kind: 'linear' | 'fork' | 'split' | 'merge' | 'loop' | 'exchange' | 'store'; members?: never }
);

export type BlockPlate = {
  purpose: string;
  steps: string[];
  diagram: BlockDrawing;
  note: string;
};
