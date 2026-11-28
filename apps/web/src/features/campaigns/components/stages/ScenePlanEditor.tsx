import React, { useState } from 'react';
import { ScenePlanItem } from '@corviin-hub/shared';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { ConfirmDialog } from '@/components/ui/Dialog';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronRight,
  Clapperboard,
} from 'lucide-react';
import { cn } from '@/lib/cn';

interface ScenePlanEditorProps {
  scenes: ScenePlanItem[];
  onChange: (nextScenes: ScenePlanItem[]) => void;
}

function createEmptyScene(sceneNumber: number): ScenePlanItem {
  return {
    id: `scene-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sceneNumber,
    title: `Scene ${sceneNumber}`,
    sceneDescription: '',
    narrationOrDialogue: '',
    visualDirection: '',
    suggestedFootage: '',
    cameraType: '',
    onScreenText: '',
    locationOrSetting: '',
    attachmentNotes: '',
    notes: '',
    isReady: false,
  };
}

function renumberScenes(list: ScenePlanItem[]): ScenePlanItem[] {
  return list.map((item, idx) => ({
    ...item,
    sceneNumber: idx + 1,
  }));
}

export function ScenePlanEditor({ scenes, onChange }: ScenePlanEditorProps) {
  const [expandedSceneIds, setExpandedSceneIds] = useState<Record<string, boolean>>({});
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedSceneIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAddScene = () => {
    const newScene = createEmptyScene(scenes.length + 1);
    onChange([...scenes, newScene]);
    setExpandedSceneIds((prev) => ({ ...prev, [newScene.id]: true }));
  };

  const handleDuplicate = (scene: ScenePlanItem, idx: number) => {
    const clone: ScenePlanItem = {
      ...scene,
      id: `scene-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${scene.title} (Copy)`,
      isReady: false,
    };
    const next = [...scenes];
    next.splice(idx + 1, 0, clone);
    onChange(renumberScenes(next));
    setExpandedSceneIds((prev) => ({ ...prev, [clone.id]: true }));
  };

  const handleMove = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= scenes.length) return;
    const next = [...scenes];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    onChange(renumberScenes(next));
  };

  const handleUpdateField = (
    id: string,
    patch: Partial<ScenePlanItem>,
  ) => {
    onChange(scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleConfirmDelete = () => {
    if (!deleteTargetId) return;
    onChange(renumberScenes(scenes.filter((s) => s.id !== deleteTargetId)));
    setDeleteTargetId(null);
  };

  const readyCount = scenes.filter((s) => s.isReady).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-ch-text-secondary">
          <span>
            {scenes.length} {scenes.length === 1 ? 'scene' : 'scenes'} planned
          </span>
          <span>•</span>
          <span className="font-medium text-ch-text-primary">
            {readyCount} marked ready
          </span>
        </div>
        <Button type="button" size="sm" variant="secondary" onClick={handleAddScene}>
          <Plus size={14} />
          <span>Add Scene</span>
        </Button>
      </div>

      {scenes.length === 0 ? (
        <div className="p-6 rounded-card border border-dashed border-ch-border bg-surface-muted/30 text-center space-y-2">
          <Clapperboard size={20} className="mx-auto text-ch-text-muted" />
          <p className="text-xs font-semibold text-ch-text-primary">
            No scenes planned yet
          </p>
          <p className="text-xs text-ch-text-secondary max-w-md mx-auto">
            Break down the script into individual scenes with visual direction, footage ideas, on-screen text, and framing notes.
          </p>
          <div className="pt-1">
            <Button type="button" size="sm" variant="primary" onClick={handleAddScene}>
              <Plus size={14} />
              <span>Add First Scene</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {scenes.map((scene, idx) => {
            const isExpanded = expandedSceneIds[scene.id] ?? idx === 0;
            return (
              <div
                key={scene.id}
                className={cn(
                  'rounded-card border bg-surface',
                  scene.isReady ? 'border-success/35' : 'border-ch-border',
                )}
              >
                {/* Scene Header */}
                <div className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-surface-muted/40 border-b border-ch-border">
                  <button
                    type="button"
                    onClick={() => toggleExpand(scene.id)}
                    className="flex items-center gap-2 text-left min-w-0 flex-1"
                  >
                    {isExpanded ? (
                      <ChevronDown size={15} className="text-ch-text-muted shrink-0" />
                    ) : (
                      <ChevronRight size={15} className="text-ch-text-muted shrink-0" />
                    )}
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-accent/10 text-accent border border-accent/20 shrink-0">
                      Scene {scene.sceneNumber}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-ch-text-primary truncate">
                      {scene.title || `Scene ${scene.sceneNumber}`}
                    </span>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateField(scene.id, { isReady: !scene.isReady })
                      }
                      className={cn(
                        'inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border min-h-[28px]',
                        scene.isReady
                          ? 'bg-success/10 text-success border-success/30'
                          : 'bg-surface text-ch-text-secondary border-ch-border hover:bg-surface-muted',
                      )}
                      aria-label={`Toggle ready status for Scene ${scene.sceneNumber}`}
                    >
                      {scene.isReady ? (
                        <CheckCircle2 size={12} />
                      ) : (
                        <Circle size={12} />
                      )}
                      <span>{scene.isReady ? 'Ready' : 'Mark Ready'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      className="p-1.5 rounded border border-ch-border bg-surface text-ch-text-secondary hover:bg-surface-muted disabled:opacity-40"
                      aria-label={`Move Scene ${scene.sceneNumber} up`}
                      title="Move up"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === scenes.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      className="p-1.5 rounded border border-ch-border bg-surface text-ch-text-secondary hover:bg-surface-muted disabled:opacity-40"
                      aria-label={`Move Scene ${scene.sceneNumber} down`}
                      title="Move down"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(scene, idx)}
                      className="p-1.5 rounded border border-ch-border bg-surface text-ch-text-secondary hover:bg-surface-muted"
                      aria-label={`Duplicate Scene ${scene.sceneNumber}`}
                      title="Duplicate scene"
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTargetId(scene.id)}
                      className="p-1.5 rounded border border-ch-border bg-surface text-ch-text-secondary hover:text-danger hover:bg-danger/10"
                      aria-label={`Delete Scene ${scene.sceneNumber}`}
                      title="Delete scene"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Collapsed Summary Preview */}
                {!isExpanded && (
                  <div className="px-3 py-2 text-xs text-ch-text-secondary flex flex-wrap gap-x-4 gap-y-1">
                    {scene.visualDirection ? (
                      <span className="truncate max-w-md">
                        <strong>Visual:</strong> {scene.visualDirection}
                      </span>
                    ) : (
                      <span className="text-ch-text-muted">
                        Click to edit narration, visuals, footage, camera, and text overlay.
                      </span>
                    )}
                    {scene.cameraType && (
                      <span>
                        <strong>Camera:</strong> {scene.cameraType}
                      </span>
                    )}
                    {scene.locationOrSetting && (
                      <span>
                        <strong>Location:</strong> {scene.locationOrSetting}
                      </span>
                    )}
                  </div>
                )}

                {/* Expanded Scene Editor */}
                {isExpanded && (
                  <div className="p-3 sm:p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        label="Scene Title / Short Label"
                        value={scene.title}
                        onChange={(e) =>
                          handleUpdateField(scene.id, { title: e.target.value })
                        }
                        placeholder="e.g., Cold Open Hook — Office Walkthrough"
                      />
                      <Input
                        label="Camera / Framing"
                        value={scene.cameraType || ''}
                        onChange={(e) =>
                          handleUpdateField(scene.id, { cameraType: e.target.value })
                        }
                        placeholder="e.g., Medium close-up, 35mm eye-level or Screen Capture"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <Textarea
                        label="Narration / Dialogue Line"
                        rows={2}
                        value={scene.narrationOrDialogue || ''}
                        onChange={(e) =>
                          handleUpdateField(scene.id, {
                            narrationOrDialogue: e.target.value,
                          })
                        }
                        placeholder="Exact spoken lines or voiceover for this scene"
                      />
                      <Textarea
                        label="Visual Direction"
                        rows={2}
                        value={scene.visualDirection || ''}
                        onChange={(e) =>
                          handleUpdateField(scene.id, {
                            visualDirection: e.target.value,
                          })
                        }
                        placeholder="What happens on screen during these lines"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <Textarea
                        label="Suggested Footage / B-Roll"
                        rows={2}
                        value={scene.suggestedFootage || ''}
                        onChange={(e) =>
                          handleUpdateField(scene.id, {
                            suggestedFootage: e.target.value,
                          })
                        }
                        placeholder="Specific B-roll shots, UI screen recording, or cutaway clips"
                      />
                      <Textarea
                        label="On-Screen Text / Lower Thirds / Props"
                        rows={2}
                        value={scene.onScreenText || ''}
                        onChange={(e) =>
                          handleUpdateField(scene.id, {
                            onScreenText: e.target.value,
                          })
                        }
                        placeholder="Callouts, metrics titles, captions, or props required"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <Input
                        label="Location / Setting"
                        value={scene.locationOrSetting || ''}
                        onChange={(e) =>
                          handleUpdateField(scene.id, {
                            locationOrSetting: e.target.value,
                          })
                        }
                        placeholder="e.g., Studio Desk / Property Lobby"
                      />
                      <Input
                        label="Scene Attachment / Asset Reference"
                        value={scene.attachmentNotes || ''}
                        onChange={(e) =>
                          handleUpdateField(scene.id, {
                            attachmentNotes: e.target.value,
                          })
                        }
                        placeholder="Reference filename or link note"
                      />
                      <Input
                        label="Production Notes"
                        value={scene.notes || ''}
                        onChange={(e) =>
                          handleUpdateField(scene.id, { notes: e.target.value })
                        }
                        placeholder="Lighting, audio, or timing cues"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Scene"
        description="Are you sure you want to remove this scene from the visual plan? Remaining scenes will be renumbered automatically."
        confirmLabel="Delete Scene"
        danger
      />
    </div>
  );
}

