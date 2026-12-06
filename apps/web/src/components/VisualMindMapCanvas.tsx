import { forwardRef, useMemo, useRef, useState } from 'react';
import { formatStudentPlainText, type MindMapNode } from '@universal-ai-learning/shared';

interface VisualMindMapCanvasProps {
  rootNode: MindMapNode;
  collapsed: Record<string, boolean>;
  onToggleCollapse: (nodeId: string) => void;
  onSelectNode?: (node: MindMapNode) => void;
  selectedNodeId?: string | null;
  zoom: number;
  panX: number;
  panY: number;
  onPanChange: (nextX: number, nextY: number) => void;
  onZoomChange?: (nextZoom: number) => void;
}

interface PositionedNode {
  node: MindMapNode;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  side: 'CENTER' | 'LEFT' | 'RIGHT';
  hasChildren: boolean;
  isCollapsed: boolean;
}

interface PositionedEdge {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  side: 'LEFT' | 'RIGHT';
  color: string;
  relationship?: string;
}

const NODE_COLORS: Record<
  MindMapNode['nodeType'],
  { fill: string; stroke: string; badge: string; text: string }
> = {
  ROOT: { fill: '#1D4ED8', stroke: '#93C5FD', badge: '#071B45', text: '#FFFFFF' },
  SUBTOPIC: { fill: '#102C5C', stroke: '#3B82F6', badge: '#1E40AF', text: '#FFFFFF' },
  CONCEPT: { fill: '#0F294E', stroke: '#60A5FA', badge: '#1D4ED8', text: '#E2ECFF' },
  DEFINITION: { fill: '#064E3B', stroke: '#34D399', badge: '#065F46', text: '#ECFDF5' },
  FORMULA: { fill: '#4C1D95', stroke: '#A78BFA', badge: '#5B21B6', text: '#F5F3FF' },
  EXAMPLE: { fill: '#78350F', stroke: '#FBBF24', badge: '#92400E', text: '#FFFBEB' },
};

const NODE_WIDTH = 190;
const ROOT_WIDTH = 220;
const NODE_HEIGHT = 62;
const ROOT_HEIGHT = 74;
const HORIZONTAL_GAP = 250;
const VERTICAL_SLOT = 84;

function countVisibleLeaves(
  node: MindMapNode,
  collapsed: Record<string, boolean>,
): number {
  const children = node.children ?? [];
  if (children.length === 0 || collapsed[node.id]) {
    return 1;
  }
  return children.reduce((sum, child) => sum + countVisibleLeaves(child, collapsed), 0);
}

function buildMindMapLayout(
  root: MindMapNode,
  collapsed: Record<string, boolean>,
): {
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  const nodes: PositionedNode[] = [];
  const edges: PositionedEdge[] = [];

  const rootX = 0;
  const rootY = 0;
  const rootChildren = root.children ?? [];
  const isRootCollapsed = Boolean(collapsed[root.id]);

  nodes.push({
    node: root,
    x: rootX,
    y: rootY,
    width: ROOT_WIDTH,
    height: ROOT_HEIGHT,
    depth: 0,
    side: 'CENTER',
    hasChildren: rootChildren.length > 0,
    isCollapsed: isRootCollapsed,
  });

  if (!isRootCollapsed && rootChildren.length > 0) {
    const rightBranch: MindMapNode[] = [];
    const leftBranch: MindMapNode[] = [];

    rootChildren.forEach((child, idx) => {
      if (idx % 2 === 0) {
        rightBranch.push(child);
      } else {
        leftBranch.push(child);
      }
    });

    const layoutSubtree = (
      branch: MindMapNode[],
      side: 'LEFT' | 'RIGHT',
      parentX: number,
      parentY: number,
      parentWidth: number,
      depth: number,
    ) => {
      const totalLeaves = branch.reduce(
        (sum, item) => sum + countVisibleLeaves(item, collapsed),
        0,
      );
      let cursorY = parentY - ((totalLeaves - 1) * VERTICAL_SLOT) / 2;

      for (const child of branch) {
        const leaves = countVisibleLeaves(child, collapsed);
        const subtreeHeight = leaves * VERTICAL_SLOT;
        const centerY = cursorY + ((leaves - 1) * VERTICAL_SLOT) / 2;
        const dir = side === 'RIGHT' ? 1 : -1;
        const x = parentX + dir * HORIZONTAL_GAP;
        const palette = NODE_COLORS[child.nodeType] ?? NODE_COLORS.CONCEPT;
        const childChildren = child.children ?? [];
        const isChildCollapsed = Boolean(collapsed[child.id]);

        nodes.push({
          node: child,
          x,
          y: centerY,
          width: NODE_WIDTH,
          height: NODE_HEIGHT,
          depth,
          side,
          hasChildren: childChildren.length > 0,
          isCollapsed: isChildCollapsed,
        });

        edges.push({
          fromX: parentX + (dir * parentWidth) / 2,
          fromY: parentY,
          toX: x - (dir * NODE_WIDTH) / 2,
          toY: centerY,
          side,
          color: palette.stroke,
          relationship: child.relationship,
        });

        if (!isChildCollapsed && childChildren.length > 0) {
          layoutSubtree(childChildren, side, x, centerY, NODE_WIDTH, depth + 1);
        }

        cursorY += subtreeHeight;
      }
    };

    if (rightBranch.length > 0) {
      layoutSubtree(rightBranch, 'RIGHT', rootX, rootY, ROOT_WIDTH, 1);
    }
    if (leftBranch.length > 0) {
      layoutSubtree(leftBranch, 'LEFT', rootX, rootY, ROOT_WIDTH, 1);
    }
  }

  let minX = -260;
  let maxX = 260;
  let minY = -180;
  let maxY = 180;
  for (const item of nodes) {
    minX = Math.min(minX, item.x - item.width / 2 - 80);
    maxX = Math.max(maxX, item.x + item.width / 2 + 80);
    minY = Math.min(minY, item.y - item.height / 2 - 70);
    maxY = Math.max(maxY, item.y + item.height / 2 + 70);
  }

  return { nodes, edges, minX, maxX, minY, maxY };
}

function truncateLabel(text: string, maxLen: number): [string, string | null] {
  if (text.length <= maxLen) return [text, null];
  const cut = text.slice(0, maxLen).lastIndexOf(' ');
  const splitAt = cut > 8 ? cut : maxLen - 2;
  const line1 = text.slice(0, splitAt).trim();
  const rest = text.slice(splitAt).trim();
  const line2 = rest.length > maxLen ? `${rest.slice(0, maxLen - 3)}...` : rest;
  return [line1, line2 || null];
}

export function exportSvgElementToSvg(
  svgElement: SVGSVGElement,
  filename: string,
): void {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  const bbox = svgElement.viewBox.baseVal;
  const width = Math.max(1200, Math.round(bbox.width || 1200));
  const height = Math.max(800, Math.round(bbox.height || 800));
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

  const serialized = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportSvgElementToPng(
  svgElement: SVGSVGElement,
  filename: string,
): Promise<void> {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  const bbox = svgElement.viewBox.baseVal;
  const width = Math.max(1200, Math.round(bbox.width || 1200));
  const height = Math.max(800, Math.round(bbox.height || 800));
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

  const serialized = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to render mind map PNG'));
      image.src = svgUrl;
    });

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.fillStyle = '#051434';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to encode PNG'));
      }, 'image/png');
    });

    const pngUrl = URL.createObjectURL(pngBlob);
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export const VisualMindMapCanvas = forwardRef<SVGSVGElement, VisualMindMapCanvasProps>(
  function VisualMindMapCanvas(
    {
      rootNode,
      collapsed,
      onToggleCollapse,
      onSelectNode,
      selectedNodeId,
      zoom,
      panX,
      panY,
      onPanChange,
      onZoomChange,
    },
    ref,
  ) {
    const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
      active: false,
      startX: 0,
      startY: 0,
      origX: 0,
      origY: 0,
    });
    const [dragging, setDragging] = useState(false);

    const layout = useMemo(
      () => buildMindMapLayout(rootNode, collapsed),
      [rootNode, collapsed],
    );

    const baseWidth = Math.max(760, layout.maxX - layout.minX);
    const baseHeight = Math.max(460, layout.maxY - layout.minY);
    const centerShiftX = -layout.minX;
    const centerShiftY = -layout.minY;

    return (
      <div
        className={`relative w-full h-[380px] sm:h-[520px] overflow-hidden rounded-xl border border-[#C5D7FF]/20 bg-[#051434] select-none ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('[data-node-action="true"]')) {
            return;
          }
          dragRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            origX: panX,
            origY: panY,
          };
          setDragging(true);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.startX;
          const dy = e.clientY - dragRef.current.startY;
          onPanChange(dragRef.current.origX + dx, dragRef.current.origY + dy);
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
          setDragging(false);
        }}
        onPointerLeave={() => {
          dragRef.current.active = false;
          setDragging(false);
        }}
        onWheel={(e) => {
          if (!onZoomChange) return;
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.1 : -0.1;
          onZoomChange(Math.min(1.8, Math.max(0.5, Number((zoom + delta).toFixed(2)))));
        }}
      >
        <div className="pointer-events-none absolute top-3 left-3 z-10 rounded-lg border border-[#C5D7FF]/20 bg-[#071B45]/90 px-2.5 py-1 text-[11px] text-[#C5D7FF]">
          Drag canvas to pan • Scroll to zoom • Click +/- on branches to expand/collapse
        </div>

        <svg
          ref={ref}
          viewBox={`0 0 ${baseWidth} ${baseHeight}`}
          className="w-full h-full"
          aria-label="Interactive visual mind map"
        >
          <defs>
            <pattern id="mm-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1" fill="#1E3A70" opacity="0.55" />
            </pattern>
          </defs>
          <rect width={baseWidth} height={baseHeight} fill="#051434" />
          <rect width={baseWidth} height={baseHeight} fill="url(#mm-grid)" />

          <g
            transform={`translate(${panX + (baseWidth * (1 - zoom)) / 2}, ${panY + (baseHeight * (1 - zoom)) / 2}) scale(${zoom}) translate(${centerShiftX}, ${centerShiftY})`}
          >
            {/* Bezier Connectors */}
            {layout.edges.map((edge, idx) => {
              const midX = (edge.fromX + edge.toX) / 2;
              const d = `M ${edge.fromX} ${edge.fromY} C ${midX} ${edge.fromY}, ${midX} ${edge.toY}, ${edge.toX} ${edge.toY}`;
              return (
                <g key={`edge-${idx}`}>
                  <path
                    d={d}
                    fill="none"
                    stroke={edge.color}
                    strokeWidth={2.2}
                    strokeOpacity={0.85}
                  />
                  {edge.relationship && (
                    <text
                      x={midX}
                      y={(edge.fromY + edge.toY) / 2 - 5}
                      textAnchor="middle"
                      fill="#93C5FD"
                      fontSize="9"
                      fontFamily="sans-serif"
                    >
                      {formatStudentPlainText(edge.relationship).slice(0, 18)}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Hierarchical Nodes */}
            {layout.nodes.map((item) => {
              const palette = NODE_COLORS[item.node.nodeType] ?? NODE_COLORS.CONCEPT;
              const [line1, line2] = truncateLabel(
                formatStudentPlainText(item.node.label),
                item.depth === 0 ? 24 : 22,
              );
              const isSelected = selectedNodeId === item.node.id;
              const topLeftX = item.x - item.width / 2;
              const topLeftY = item.y - item.height / 2;
              const toggleX =
                item.side === 'LEFT'
                  ? topLeftX - 10
                  : item.x + item.width / 2 + 10;

              return (
                <g
                  key={item.node.id}
                  data-node-action="true"
                  className="cursor-pointer"
                  onClick={() => onSelectNode?.(item.node)}
                >
                  <rect
                    x={topLeftX}
                    y={topLeftY}
                    width={item.width}
                    height={item.height}
                    rx={12}
                    fill={palette.fill}
                    stroke={isSelected ? '#FFFFFF' : palette.stroke}
                    strokeWidth={isSelected ? 3 : item.depth === 0 ? 2.5 : 1.5}
                  />

                  {/* Node Type Tag */}
                  <rect
                    x={topLeftX + 8}
                    y={topLeftY + 6}
                    width={64}
                    height={14}
                    rx={7}
                    fill={palette.badge}
                  />
                  <text
                    x={topLeftX + 40}
                    y={topLeftY + 16}
                    textAnchor="middle"
                    fill="#C5D7FF"
                    fontSize="8"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    {item.node.nodeType}
                  </text>

                  {/* Node Label */}
                  <text
                    x={item.x}
                    y={line2 ? item.y + 4 : item.y + 10}
                    textAnchor="middle"
                    fill={palette.text}
                    fontSize={item.depth === 0 ? '13' : '11.5'}
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    {line1}
                  </text>
                  {line2 && (
                    <text
                      x={item.x}
                      y={item.y + 19}
                      textAnchor="middle"
                      fill={palette.text}
                      fontSize={item.depth === 0 ? '12' : '11'}
                      fontWeight="600"
                      fontFamily="sans-serif"
                    >
                      {line2}
                    </text>
                  )}

                  {/* Branch Expand/Collapse Control */}
                  {item.hasChildren && (
                    <g
                      data-node-action="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleCollapse(item.node.id);
                      }}
                    >
                      <circle
                        cx={toggleX}
                        cy={item.y}
                        r={10}
                        fill="#071B45"
                        stroke={palette.stroke}
                        strokeWidth={1.5}
                      />
                      <text
                        x={toggleX}
                        y={item.y + 3.5}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="12"
                        fontWeight="bold"
                        fontFamily="sans-serif"
                      >
                        {item.isCollapsed ? '+' : '−'}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    );
  },
);
