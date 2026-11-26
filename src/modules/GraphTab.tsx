import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  LayoutGrid,
  Link2,
  Maximize2,
  Plus,
  Search,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { uid, useResearchStore } from '../hooks/useResearchStore';
import { useToast } from '../hooks/useToast';
import type {
  GraphEdge,
  GraphNode,
  GraphNodeCategory,
  Project,
} from '../types/research';
import { downloadTextFile, slugifyFilename } from '../utils/exportHelpers';

interface GraphTabProps {
  project: Project;
  focusEntityId?: string;
}

const CATEGORY_COLORS: Record<GraphNodeCategory, string> = {
  concept: '#8B5CF6',
  entity: '#38BDF8',
  method: '#22C55E',
  evidence: '#F59E0B',
  question: '#EC4899',
};

export const GraphTab: React.FC<GraphTabProps> = ({ project, focusEntityId }) => {
  const {
    graphNodes,
    graphEdges,
    sources,
    questions,
    saveGraphNode,
    deleteGraphNode,
    saveGraphEdge,
    deleteGraphEdge,
  } = useResearchStore();
  const { notify } = useToast();

  const projectNodes = useMemo(
    () => graphNodes.filter((n) => n.projectId === project.id),
    [graphNodes, project.id]
  );
  const projectEdges = useMemo(
    () => graphEdges.filter((e) => e.projectId === project.id),
    [graphEdges, project.id]
  );
  const projectSources = useMemo(
    () => sources.filter((s) => s.projectId === project.id),
    [sources, project.id]
  );
  const projectQuestions = useMemo(
    () => questions.filter((q) => q.projectId === project.id),
    [questions, project.id]
  );

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    focusEntityId || projectNodes[0]?.id || null
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  // Local smooth drag positions
  const [dragPositions, setDragPositions] = useState<Record<string, { x: number; y: number }>>({});
  const dragState = useRef<{
    type: 'node' | 'pan' | null;
    nodeId?: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  }>({ type: null, startClientX: 0, startClientY: 0, origX: 0, origY: 0 });

  // New Node Form
  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState<GraphNodeCategory>('concept');

  // Connect Edge Form
  const [edgeTargetId, setEdgeTargetId] = useState('');
  const [edgeLabel, setEdgeLabel] = useState('relates to');

  // Confirm delete node
  const [deleteTarget, setDeleteTarget] = useState<GraphNode | null>(null);

  useEffect(() => {
    if (focusEntityId && projectNodes.some((n) => n.id === focusEntityId)) {
      setSelectedNodeId(focusEntityId);
    }
  }, [focusEntityId, projectNodes]);

  const selectedNode = useMemo(
    () => projectNodes.find((n) => n.id === selectedNodeId) || null,
    [projectNodes, selectedNodeId]
  );

  const getPos = (node: GraphNode) => dragPositions[node.id] || { x: node.x, y: node.y };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const state = dragState.current;
    if (!state.type) return;

    const dx = (e.clientX - state.startClientX) / zoom;
    const dy = (e.clientY - state.startClientY) / zoom;

    if (state.type === 'node' && state.nodeId) {
      setDragPositions((prev) => ({
        ...prev,
        [state.nodeId!]: {
          x: Math.round(state.origX + dx),
          y: Math.round(state.origY + dy),
        },
      }));
    } else if (state.type === 'pan') {
      setPan({
        x: state.origX + (e.clientX - state.startClientX),
        y: state.origY + (e.clientY - state.startClientY),
      });
    }
  };

  const handlePointerUp = async () => {
    const state = dragState.current;
    if (state.type === 'node' && state.nodeId) {
      const moved = dragPositions[state.nodeId];
      const node = projectNodes.find((n) => n.id === state.nodeId);
      if (moved && node && (moved.x !== node.x || moved.y !== node.y)) {
        await saveGraphNode({ ...node, x: moved.x, y: moved.y });
      }
      setDragPositions((prev) => {
        const copy = { ...prev };
        delete copy[state.nodeId!];
        return copy;
      });
    }
    dragState.current = { type: null, startClientX: 0, startClientY: 0, origX: 0, origY: 0 };
  };

  const handleCreateNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    const idx = projectNodes.length;
    const angle = (idx * 1.15) % (Math.PI * 2);
    const radius = 110 + (idx % 4) * 35;
    const node: GraphNode = {
      id: uid('node'),
      projectId: project.id,
      label: newLabel.trim(),
      category: newCategory,
      description: '',
      x: Math.round(380 + Math.cos(angle) * radius),
      y: Math.round(240 + Math.sin(angle) * radius),
      linkedSourceIds: [],
      linkedQuestionIds: [],
    };
    await saveGraphNode(node, true);
    setNewLabel('');
    setSelectedNodeId(node.id);
    notify(`Added node "${node.label}".`, 'success');
  };

  const handleCreateEdge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNode || !edgeTargetId || edgeTargetId === selectedNode.id) return;
    const edge: GraphEdge = {
      id: uid('edge'),
      projectId: project.id,
      sourceNodeId: selectedNode.id,
      targetNodeId: edgeTargetId,
      label: edgeLabel.trim() || 'relates to',
    };
    await saveGraphEdge(edge);
    setEdgeTargetId('');
    notify('Relationship connected.', 'success');
  };

  const handleAutoArrange = async () => {
    if (projectNodes.length === 0) return;
    const cols = Math.max(2, Math.ceil(Math.sqrt(projectNodes.length)));
    for (let i = 0; i < projectNodes.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      await saveGraphNode({
        ...projectNodes[i],
        x: 160 + col * 210,
        y: 120 + row * 140,
      });
    }
    setPan({ x: 0, y: 0 });
    setZoom(1);
    notify('Arranged graph layout.', 'info');
  };

  const handleExportGraph = () => {
    const payload = {
      projectId: project.id,
      projectTitle: project.title,
      exportedAt: new Date().toISOString(),
      nodes: projectNodes,
      edges: projectEdges,
    };
    downloadTextFile(
      `${slugifyFilename(project.title)}-knowledge-graph.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    notify('Exported knowledge graph JSON.', 'success');
  };

  const nodeMap = useMemo(() => {
    const map = new Map<string, GraphNode>();
    for (const n of projectNodes) map.set(n.id, n);
    return map;
  }, [projectNodes]);

  const highlightedIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return new Set<string>();
    return new Set(
      projectNodes
        .filter(
          (n) =>
            n.label.toLowerCase().includes(q) || n.description.toLowerCase().includes(q)
        )
        .map((n) => n.id)
    );
  }, [projectNodes, searchQuery]);

  const connectedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return projectEdges.filter(
      (e) => e.sourceNodeId === selectedNode.id || e.targetNodeId === selectedNode.id
    );
  }, [projectEdges, selectedNode]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Graph Canvas Area */}
      <div className="xl:col-span-8 rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] overflow-hidden flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--dr-border)] p-3">
          <form onSubmit={handleCreateNode} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="New concept or entity..."
              className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as GraphNodeCategory)}
              aria-label="Node category"
              className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-1.5 text-xs text-[var(--dr-text)]"
            >
              <option value="concept">Concept</option>
              <option value="entity">Entity</option>
              <option value="method">Method</option>
              <option value="evidence">Evidence</option>
              <option value="question">Question</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--dr-primary)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Node</span>
            </button>
          </form>

          <div className="flex items-center gap-1.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--dr-secondary)] absolute left-2.5 top-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find node..."
                className="w-32 sm:w-40 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] pl-8 pr-2 py-1.5 text-xs text-[var(--dr-text)] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              title="Zoom in"
              className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.15).toFixed(2))))}
              title="Zoom out"
              className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              title="Reset view"
              className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleAutoArrange}
              title="Arrange grid"
              className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleExportGraph}
              title="Export graph JSON"
              className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="relative h-[520px] bg-[var(--dr-bg)] select-none overflow-hidden">
          {projectNodes.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-2">
              <p className="text-sm font-medium text-[var(--dr-text)]">
                Knowledge graph is empty
              </p>
              <p className="text-xs text-[var(--dr-secondary)] max-w-sm">
                Add concept, entity, method, or evidence nodes above, drag them into position, and connect relationships.
              </p>
            </div>
          ) : (
            <svg
              className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
              onPointerDown={(e) => {
                if ((e.target as Element).tagName === 'svg') {
                  dragState.current = {
                    type: 'pan',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origX: pan.x,
                    origY: pan.y,
                  };
                }
              }}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              onWheel={(e) => {
                e.preventDefault();
                const delta = e.deltaY < 0 ? 0.08 : -0.08;
                setZoom((z) => Math.max(0.45, Math.min(2.2, Number((z + delta).toFixed(2)))));
              }}
            >
              <defs>
                <marker
                  id="arrow-head"
                  viewBox="0 0 10 10"
                  refX="26"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
                </marker>
              </defs>

              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {/* Edges */}
                {projectEdges.map((edge) => {
                  const sNode = nodeMap.get(edge.sourceNodeId);
                  const tNode = nodeMap.get(edge.targetNodeId);
                  if (!sNode || !tNode) return null;
                  const p1 = getPos(sNode);
                  const p2 = getPos(tNode);
                  const mx = (p1.x + p2.x) / 2;
                  const my = (p1.y + p2.y) / 2;
                  return (
                    <g key={edge.id}>
                      <line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke="#475569"
                        strokeWidth={1.6}
                        markerEnd="url(#arrow-head)"
                      />
                      {edge.label && (
                        <text
                          x={mx}
                          y={my - 6}
                          textAnchor="middle"
                          fontSize="11"
                          fill="#9CA3AF"
                        >
                          {edge.label}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Nodes */}
                {projectNodes.map((node) => {
                  const pos = getPos(node);
                  const isSelected = selectedNodeId === node.id;
                  const isHighlighted = highlightedIds.has(node.id);
                  const color = CATEGORY_COLORS[node.category];

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${pos.x}, ${pos.y})`}
                      className="cursor-pointer"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedNodeId(node.id);
                        dragState.current = {
                          type: 'node',
                          nodeId: node.id,
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          origX: pos.x,
                          origY: pos.y,
                        };
                      }}
                    >
                      {(isSelected || isHighlighted) && (
                        <circle
                          r={27}
                          fill="none"
                          stroke={isHighlighted ? '#38BDF8' : '#F3F4F6'}
                          strokeWidth={1.5}
                          strokeDasharray={isHighlighted ? '4 2' : undefined}
                        />
                      )}
                      <circle
                        r={20}
                        fill="#171B24"
                        stroke={color}
                        strokeWidth={2.5}
                      />
                      <circle r={5} fill={color} />
                      <text
                        y={35}
                        textAnchor="middle"
                        fontSize="12"
                        fontWeight="600"
                        fill="#F3F4F6"
                      >
                        {node.label.length > 24 ? `${node.label.slice(0, 22)}…` : node.label}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          )}
        </div>
      </div>

      {/* Inspector Sidebar */}
      <aside className="xl:col-span-4 rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5 space-y-5">
        {!selectedNode ? (
          <div className="py-12 text-center text-xs text-[var(--dr-secondary)]">
            Select a node on the graph canvas to edit its description, relationships, and linked evidence.
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2 border-b border-[var(--dr-border)] pb-3">
              <div>
                <span className="text-xs capitalize text-[var(--dr-accent)]">
                  {selectedNode.category} Node
                </span>
                <h3 className="text-base font-semibold text-[var(--dr-text)]">
                  {selectedNode.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(selectedNode)}
                aria-label="Delete node"
                className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-rose-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                  Node Label
                </label>
                <input
                  type="text"
                  value={selectedNode.label}
                  onChange={(e) => saveGraphNode({ ...selectedNode, label: e.target.value })}
                  className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                  Category
                </label>
                <select
                  value={selectedNode.category}
                  onChange={(e) =>
                    saveGraphNode({
                      ...selectedNode,
                      category: e.target.value as GraphNodeCategory,
                    })
                  }
                  className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs text-[var(--dr-text)]"
                >
                  <option value="concept">Concept</option>
                  <option value="entity">Entity</option>
                  <option value="method">Method</option>
                  <option value="evidence">Evidence</option>
                  <option value="question">Question</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={selectedNode.description}
                  onChange={(e) =>
                    saveGraphNode({ ...selectedNode, description: e.target.value })
                  }
                  placeholder="Explain this concept or entity..."
                  className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                />
              </div>
            </div>

            {/* Connect Relationship */}
            <div className="pt-3 border-t border-[var(--dr-border)] space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--dr-text)]">
                <Link2 className="w-3.5 h-3.5 text-[var(--dr-accent)]" />
                <span>Relationships ({connectedEdges.length})</span>
              </div>

              {projectNodes.length > 1 && (
                <form onSubmit={handleCreateEdge} className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={edgeLabel}
                      onChange={(e) => setEdgeLabel(e.target.value)}
                      placeholder="supports / causes..."
                      className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-1.5 text-xs text-[var(--dr-text)]"
                    />
                    <select
                      value={edgeTargetId}
                      onChange={(e) => setEdgeTargetId(e.target.value)}
                      aria-label="Target node"
                      className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-1.5 text-xs text-[var(--dr-text)]"
                    >
                      <option value="">Target node...</option>
                      {projectNodes
                        .filter((n) => n.id !== selectedNode.id)
                        .map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.label}
                          </option>
                        ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={!edgeTargetId}
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-sidebar)] py-1.5 text-xs font-medium text-[var(--dr-text)] hover:border-[var(--dr-primary)] disabled:opacity-40"
                  >
                    Connect Relationship
                  </button>
                </form>
              )}

              {connectedEdges.length > 0 && (
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {connectedEdges.map((e) => {
                    const otherId =
                      e.sourceNodeId === selectedNode.id ? e.targetNodeId : e.sourceNodeId;
                    const other = nodeMap.get(otherId);
                    const dir = e.sourceNodeId === selectedNode.id ? '→' : '←';
                    return (
                      <div
                        key={e.id}
                        className="flex items-center justify-between gap-2 rounded border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate text-[var(--dr-text)]">
                          {dir} <span className="text-[var(--dr-secondary)]">{e.label}</span>{' '}
                          {other?.label || 'Node'}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteGraphEdge(e)}
                          aria-label="Delete relationship"
                          className="text-[var(--dr-secondary)] hover:text-rose-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Link to Sources & Questions */}
            <div className="pt-3 border-t border-[var(--dr-border)] space-y-3">
              {projectSources.length > 0 && (
                <div>
                  <span className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    Linked Sources
                  </span>
                  <div className="max-h-24 overflow-y-auto rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] divide-y divide-[var(--dr-border)]">
                    {projectSources.map((s) => {
                      const linked = selectedNode.linkedSourceIds.includes(s.id);
                      return (
                        <label
                          key={s.id}
                          className="flex items-center gap-2 px-2.5 py-1.5 text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={linked}
                            onChange={() =>
                              saveGraphNode({
                                ...selectedNode,
                                linkedSourceIds: linked
                                  ? selectedNode.linkedSourceIds.filter((id) => id !== s.id)
                                  : [...selectedNode.linkedSourceIds, s.id],
                              })
                            }
                            className="accent-violet-500"
                          />
                          <span className="truncate text-[var(--dr-text)]">{s.title}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {projectQuestions.length > 0 && (
                <div>
                  <span className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    Linked Research Questions
                  </span>
                  <div className="max-h-24 overflow-y-auto rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] divide-y divide-[var(--dr-border)]">
                    {projectQuestions.map((q) => {
                      const linked = selectedNode.linkedQuestionIds.includes(q.id);
                      return (
                        <label
                          key={q.id}
                          className="flex items-center gap-2 px-2.5 py-1.5 text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={linked}
                            onChange={() =>
                              saveGraphNode({
                                ...selectedNode,
                                linkedQuestionIds: linked
                                  ? selectedNode.linkedQuestionIds.filter((id) => id !== q.id)
                                  : [...selectedNode.linkedQuestionIds, q.id],
                              })
                            }
                            className="accent-violet-500"
                          />
                          <span className="truncate text-[var(--dr-text)]">{q.question}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </aside>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Graph Node"
        description={`Delete "${deleteTarget?.label}" and all of its connected relationships?`}
        confirmLabel="Delete Node"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteGraphNode(deleteTarget);
            setSelectedNodeId(null);
            setDeleteTarget(null);
            notify('Node removed.', 'success');
          }
        }}
      />
    </div>
  );
};
