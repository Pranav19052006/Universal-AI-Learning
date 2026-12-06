import type { LearningResourceDTO, MindMapDTO, MindMapNode } from '@universal-ai-learning/shared';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AIWorkspaceShell } from '../../components/AIWorkspaceShell';
import { DocumentExportModal } from '../../components/DocumentExportModal';
import { MathText } from '../../components/MathText';
import {
  VisualMindMapCanvas,
  exportSvgElementToPng,
} from '../../components/VisualMindMapCanvas';
import { usePageMeta } from '../../hooks/usePageMeta';
import { aiApi } from '../../lib/aiApi';
import { apiRequest } from '../../lib/apiClient';

function MindMapBranch({
  node,
  collapsed,
  onToggle,
  onRegenerateBranch,
  regeneratingNodeId,
  depth = 0,
}: {
  node: MindMapNode;
  collapsed: Record<string, boolean>;
  onToggle: (id: string) => void;
  onRegenerateBranch: (id: string) => void;
  regeneratingNodeId: string | null;
  depth?: number;
}) {
  const hasChildren = (node.children?.length ?? 0) > 0;
  const isCollapsed = Boolean(collapsed[node.id]);

  return (
    <div className={depth > 0 ? 'ml-6 pl-4 border-l border-[#3B82F6]/35 mt-3' : ''}>
      <div className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 p-3 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {hasChildren && (
              <button
                type="button"
                onClick={() => onToggle(node.id)}
                className="rounded-md bg-[#102C5C] p-1 text-[#C5D7FF] hover:text-white cursor-pointer"
                aria-label={isCollapsed ? 'Expand branch' : 'Collapse branch'}
              >
                {isCollapsed ? (
                  <ChevronRight className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}
            <span className="rounded-md bg-[#3B82F6]/20 px-2 py-0.5 text-[10px] font-bold uppercase text-[#C5D7FF]">
              {node.nodeType}
            </span>
            <span className="text-sm font-bold text-white">
              <MathText text={node.label} inline />
            </span>
          </div>

          {depth > 0 && (
            <button
              type="button"
              disabled={regeneratingNodeId === node.id}
              onClick={() => onRegenerateBranch(node.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#3B82F6]/40 px-2 py-1 text-[11px] text-[#C5D7FF] hover:bg-[#3B82F6] hover:text-white cursor-pointer"
            >
              {regeneratingNodeId === node.id ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
              Regenerate Branch
            </button>
          )}
        </div>

        {node.summary && (
          <div className="mt-1.5 text-xs text-[#C5D7FF]">
            <MathText text={node.summary} />
          </div>
        )}
        {node.formula && (
          <div className="mt-1.5 rounded-lg bg-[#102C5C] px-2.5 py-1 text-xs text-blue-200">
            Formula: <MathText text={node.formula} inline />
          </div>
        )}
        {node.example && (
          <div className="mt-1 text-[11px] text-emerald-200">
            Example: <MathText text={node.example} />
          </div>
        )}
      </div>

      {hasChildren && !isCollapsed && (
        <div>
          {node.children.map((child) => (
            <MindMapBranch
              key={child.id}
              node={child}
              collapsed={collapsed}
              onToggle={onToggle}
              onRegenerateBranch={onRegenerateBranch}
              regeneratingNodeId={regeneratingNodeId}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function AIMindMapsPage() {
  usePageMeta(
    'Interactive AI Mind Maps',
    'Generate hierarchical concept trees with expand/collapse, zoom, pan, and branch regeneration.',
  );
  const [searchParams] = useSearchParams();

  const [mindMaps, setMindMaps] = useState<MindMapDTO[]>([]);
  const [selectedMap, setSelectedMap] = useState<MindMapDTO | null>(null);
  const [resources, setResources] = useState<LearningResourceDTO[]>([]);

  const [resourceId, setResourceId] = useState(() => searchParams.get('resourceId') ?? '');
  const [topicPrompt, setTopicPrompt] = useState('');
  const [maxDepth, setMaxDepth] = useState(3);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [viewMode, setViewMode] = useState<'VISUAL' | 'OUTLINE'>('VISUAL');
  const [selectedNode, setSelectedNode] = useState<MindMapNode | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [generating, setGenerating] = useState(false);
  const [regeneratingNodeId, setRegeneratingNodeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadMaps() {
    try {
      const list = await aiApi.listMindMaps();
      setMindMaps(list);
      if (list.length > 0 && !selectedMap) setSelectedMap(list[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load mind maps.');
    }
  }

  useEffect(() => {
    void loadMaps();
    apiRequest<LearningResourceDTO[]>('/resources?limit=30')
      .then(setResources)
      .catch(() => setResources([]));
  }, []);

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      const res = await aiApi.generateMindMap({
        resourceId: resourceId || null,
        topicPrompt: topicPrompt.trim() || undefined,
        maxDepth,
      });
      setSelectedMap(res.mindMap);
      setCollapsed({});
      setZoom(1);
      setPanX(0);
      await loadMaps();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate mind map.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleRegenerateBranch(nodeId: string) {
    if (!selectedMap) return;
    setRegeneratingNodeId(nodeId);
    setError(null);
    try {
      const res = await aiApi.regenerateMindMapBranch(selectedMap.id, nodeId);
      setSelectedMap(res.mindMap);
      await loadMaps();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate branch.');
    } finally {
      setRegeneratingNodeId(null);
    }
  }

  function exportJson() {
    if (!selectedMap) return;
    const blob = new Blob([JSON.stringify(selectedMap, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedMap.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDelete(id: string) {
    try {
      await aiApi.deleteMindMap(id);
      if (selectedMap?.id === id) setSelectedMap(null);
      await loadMaps();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete mind map.');
    }
  }

  return (
    <AIWorkspaceShell
      title="Interactive Mind Map Generator"
      subtitle="Visualize subjects, chapters, concepts, definitions, formulas, and examples in an interactive hierarchical map."
    >
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <label className="md:col-span-3 space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Source Resource (Optional)</span>
          <select
            value={resourceId}
            onChange={(e) => setResourceId(e.target.value)}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          >
            <option value="">Topic prompt only</option>
            {resources.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </label>
        <label className="md:col-span-5 space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Topic / Concept Focus</span>
          <input
            type="text"
            value={topicPrompt}
            onChange={(e) => setTopicPrompt(e.target.value)}
            placeholder="e.g., Organic Reaction Mechanisms or Operating Systems Scheduling"
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          />
        </label>
        <label className="md:col-span-2 space-y-1 text-xs">
          <span className="text-[#C5D7FF]">Tree Depth</span>
          <select
            value={maxDepth}
            onChange={(e) => setMaxDepth(Number(e.target.value))}
            className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
          >
            <option value={2}>2 Levels</option>
            <option value={3}>3 Levels</option>
            <option value={4}>4 Levels</option>
          </select>
        </label>
        <button
          type="submit"
          disabled={generating || (!resourceId && !topicPrompt.trim())}
          className="md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50 cursor-pointer"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Generate
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2.5 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <aside className="lg:col-span-3 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-white">Saved Maps ({mindMaps.length})</h2>
          {mindMaps.length === 0 ? (
            <p className="text-xs text-[#C5D7FF]/80">No mind maps generated yet.</p>
          ) : (
            mindMaps.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl border p-2.5 flex items-start justify-between gap-2 ${
                  selectedMap?.id === m.id
                    ? 'border-[#3B82F6] bg-[#071B45]'
                    : 'border-[#C5D7FF]/15 bg-[#071B45]/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMap(m);
                    setCollapsed({});
                    setSelectedNode(m.rootNode);
                    setZoom(1);
                    setPanX(0);
                    setPanY(0);
                  }}
                  className="text-left flex-1 text-xs font-semibold text-white cursor-pointer"
                >
                  {m.title}
                </button>
                <button
                  type="button"
                  aria-label="Delete mind map"
                  onClick={() => void handleDelete(m.id)}
                  className="text-[#C5D7FF]/70 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </aside>

        <section className="lg:col-span-9 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4">
          {!selectedMap ? (
            <p className="text-sm text-[#C5D7FF]">Generate or pick a mind map to explore.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-white">{selectedMap.title}</h2>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <div className="inline-flex rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode('VISUAL')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        viewMode === 'VISUAL'
                          ? 'bg-[#3B82F6] text-white'
                          : 'text-[#C5D7FF] hover:text-white'
                      }`}
                    >
                      Visual Map
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('OUTLINE')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        viewMode === 'OUTLINE'
                          ? 'bg-[#3B82F6] text-white'
                          : 'text-[#C5D7FF] hover:text-white'
                      }`}
                    >
                      Tree Outline
                    </button>
                  </div>
                  <button
                    type="button"
                    aria-label="Zoom out"
                    onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(1))))}
                    className="rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2.5 py-1.5 text-white cursor-pointer"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setPanX(0);
                      setPanY(0);
                    }}
                    className="rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2.5 py-1.5 text-[#C5D7FF] cursor-pointer"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(1))))}
                    className="rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2.5 py-1.5 text-white cursor-pointer"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!svgRef.current) return;
                      const slug =
                        selectedMap.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') ||
                        'mind-map';
                      void exportSvgElementToPng(svgRef.current, `${slug}.png`);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2.5 py-1.5 text-white cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-400" />
                    PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportModalOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#3B82F6]/50 bg-[#071B45] px-2.5 py-1.5 text-white cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[#3B82F6]" />
                    PDF / PPTX
                  </button>
                  <button
                    type="button"
                    onClick={exportJson}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2.5 py-1.5 text-[#C5D7FF] cursor-pointer"
                  >
                    JSON
                  </button>
                </div>
              </div>

              {viewMode === 'VISUAL' ? (
                <div className="space-y-3">
                  <VisualMindMapCanvas
                    ref={svgRef}
                    rootNode={selectedMap.rootNode}
                    collapsed={collapsed}
                    onToggleCollapse={(id) =>
                      setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }))
                    }
                    onSelectNode={setSelectedNode}
                    selectedNodeId={selectedNode?.id ?? null}
                    zoom={zoom}
                    panX={panX}
                    panY={panY}
                    onPanChange={(nextX, nextY) => {
                      setPanX(nextX);
                      setPanY(nextY);
                    }}
                    onZoomChange={setZoom}
                  />
                  {selectedNode && (
                    <div className="rounded-xl border border-[#C5D7FF]/20 bg-[#071B45] p-3 flex flex-wrap items-start justify-between gap-3 text-xs">
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[#3B82F6]/20 px-2 py-0.5 text-[10px] font-bold text-[#93C5FD]">
                            {selectedNode.nodeType}
                          </span>
                          <span className="font-bold text-white">
                            <MathText text={selectedNode.label} inline />
                          </span>
                        </div>
                        {selectedNode.summary && (
                          <div className="text-[#C5D7FF]">
                            <MathText text={selectedNode.summary} />
                          </div>
                        )}
                        {selectedNode.formula && (
                          <div className="text-purple-200">
                            Formula: <MathText text={selectedNode.formula} inline />
                          </div>
                        )}
                        {selectedNode.example && (
                          <div className="text-amber-200">
                            Example: <MathText text={selectedNode.example} />
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={regeneratingNodeId === selectedNode.id}
                        onClick={() => void handleRegenerateBranch(selectedNode.id)}
                        className="rounded-lg border border-[#3B82F6]/50 px-3 py-1.5 text-[11px] font-semibold text-[#C5D7FF] hover:bg-[#3B82F6] hover:text-white cursor-pointer"
                      >
                        {regeneratingNodeId === selectedNode.id
                          ? 'Regenerating...'
                          : 'Regenerate Branch'}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="overflow-auto rounded-xl bg-[#051434] border border-[#C5D7FF]/15 p-4 max-h-[580px]">
                  <div
                    style={{
                      transform: `translateX(${panX}px) scale(${zoom})`,
                      transformOrigin: 'top left',
                    }}
                  >
                    <MindMapBranch
                      node={selectedMap.rootNode}
                      collapsed={collapsed}
                      onToggle={(id) =>
                        setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }))
                      }
                      onRegenerateBranch={(id) => void handleRegenerateBranch(id)}
                      regeneratingNodeId={regeneratingNodeId}
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {selectedMap && (
        <DocumentExportModal
          isOpen={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          defaultExportType="MIND_MAP"
          sourceId={selectedMap.id}
          defaultTitle={selectedMap.title}
          defaultChapterTitle={selectedMap.title}
        />
      )}
    </AIWorkspaceShell>
  );
}
