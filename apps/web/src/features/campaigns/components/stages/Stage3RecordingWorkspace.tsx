import React, { useState, useEffect } from 'react';
import {
  CampaignItem,
  FootageChecklistItem,
  UpdateCampaignDto,
} from '@corviin-hub/shared';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import {
  Video,
  CheckCircle2,
  Circle,
  RotateCcw,
  Plus,
  Trash2,
  Save,
} from 'lucide-react';
import { cn } from '@/lib/cn';

interface Stage3RecordingWorkspaceProps {
  campaign: CampaignItem;
  onSaveCampaign: (dto: UpdateCampaignDto) => Promise<void>;
  onSaveChecklist: (items: FootageChecklistItem[]) => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  isSaving: boolean;
}

const CATEGORY_LABELS: Record<FootageChecklistItem['category'], string> = {
  SCENE: 'Main Scene',
  B_ROLL: 'B-Roll',
  VOICEOVER: 'Voiceover',
  SCREEN_RECORDING: 'Screen Recording',
};

const NEXT_STATUS: Record<FootageChecklistItem['status'], FootageChecklistItem['status']> = {
  MISSING: 'DONE',
  DONE: 'RETAKE',
  RETAKE: 'MISSING',
};

export function Stage3RecordingWorkspace({
  campaign,
  onSaveCampaign,
  onSaveChecklist,
  onDirtyChange,
  isSaving,
}: Stage3RecordingWorkspaceProps) {
  const [recordingDate, setRecordingDate] = useState(
    campaign.recordingDate ? campaign.recordingDate.slice(0, 10) : '',
  );
  const [recordingLocation, setRecordingLocation] = useState(campaign.recordingLocation || '');
  const [retakeNotes, setRetakeNotes] = useState(campaign.retakeNotes || '');
  const [recordingNotes, setRecordingNotes] = useState(campaign.recordingNotes || '');
  const [checklist, setChecklist] = useState<FootageChecklistItem[]>(
    campaign.footageChecklist || [],
  );

  const [newShotLabel, setNewShotLabel] = useState('');
  const [newShotCategory, setNewShotCategory] =
    useState<FootageChecklistItem['category']>('SCENE');
  const [newShotNotes, setNewShotNotes] = useState('');
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    setRecordingDate(campaign.recordingDate ? campaign.recordingDate.slice(0, 10) : '');
    setRecordingLocation(campaign.recordingLocation || '');
    setRetakeNotes(campaign.retakeNotes || '');
    setRecordingNotes(campaign.recordingNotes || '');
    setChecklist(campaign.footageChecklist || []);
    setIsDirty(false);
    onDirtyChange(false);
  }, [campaign.id, campaign.updatedAt]);

  const markDirty = () => {
    if (!isDirty) {
      setIsDirty(true);
      onDirtyChange(true);
    }
  };

  const handleSaveLogistics = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveCampaign({
      recordingDate: recordingDate ? new Date(recordingDate).toISOString() : undefined,
      recordingLocation: recordingLocation.trim() || undefined,
      retakeNotes: retakeNotes.trim() || undefined,
      recordingNotes: recordingNotes.trim() || undefined,
    });
    setIsDirty(false);
    onDirtyChange(false);
  };

  const handleAddShot = async () => {
    if (!newShotLabel.trim()) return;
    const item: FootageChecklistItem = {
      id: `ftg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      label: newShotLabel.trim(),
      category: newShotCategory,
      status: 'MISSING',
      notes: newShotNotes.trim() || undefined,
    };
    const next = [...checklist, item];
    setChecklist(next);
    setNewShotLabel('');
    setNewShotNotes('');
    await onSaveChecklist(next);
  };

  const handleCycleStatus = async (id: string) => {
    const next = checklist.map((item) =>
      item.id === id ? { ...item, status: NEXT_STATUS[item.status] } : item,
    );
    setChecklist(next);
    await onSaveChecklist(next);
  };

  const handleDeleteShotConfirm = async () => {
    if (!deleteItemId) return;
    const next = checklist.filter((i) => i.id !== deleteItemId);
    setChecklist(next);
    setDeleteItemId(null);
    await onSaveChecklist(next);
  };

  const doneCount = checklist.filter((c) => c.status === 'DONE').length;

  return (
    <div className="space-y-4">
      {/* Shoot Logistics */}
      <form onSubmit={handleSaveLogistics}>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Video size={16} className="text-accent shrink-0" />
              <div>
                <h2 className="text-sm font-bold text-ch-text-primary">
                  Stage 3 — Recording & Production Logistics
                </h2>
                <p className="text-xs text-ch-text-secondary">
                  Record shoot dates, locations, equipment notes, and upload raw files below.
                </p>
              </div>
            </div>
            <Button type="submit" size="sm" variant="primary" loading={isSaving}>
              <Save size={14} />
              <span>Save Logistics</span>
            </Button>
          </CardHeader>

          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Shoot / Recording Date"
                type="date"
                value={recordingDate}
                onChange={(e) => {
                  setRecordingDate(e.target.value);
                  markDirty();
                }}
              />
              <Input
                label="Recording Location / Studio"
                value={recordingLocation}
                onChange={(e) => {
                  setRecordingLocation(e.target.value);
                  markDirty();
                }}
                placeholder="e.g., Studio B / Client Property Site"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Textarea
                label="Production & Equipment Notes"
                rows={2}
                value={recordingNotes}
                onChange={(e) => {
                  setRecordingNotes(e.target.value);
                  markDirty();
                }}
                placeholder="Mic setup, lighting rig, 4K 30fps settings, screen capture resolution"
              />
              <Textarea
                label="Retake / Pickup Notes"
                rows={2}
                value={retakeNotes}
                onChange={(e) => {
                  setRetakeNotes(e.target.value);
                  markDirty();
                }}
                placeholder="Any specific pickup lines or audio retakes needed"
              />
            </div>
          </CardBody>
        </Card>
      </form>

      {/* Footage Shot Checklist */}
      <Card>
        <CardHeader>
          <div>
            <h3 className="text-sm font-bold text-ch-text-primary">
              Shot & Recording Checklist
            </h3>
            <p className="text-xs text-ch-text-secondary">
              {doneCount} of {checklist.length} shots marked Done. Click a status pill to cycle (Missing → Done → Retake).
            </p>
          </div>
        </CardHeader>

        <CardBody className="space-y-4">
          {/* Add Shot Row */}
          <div className="p-3 rounded-card border border-ch-border bg-surface-muted/40 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
            <div className="md:col-span-5">
              <Input
                label="Shot / Clip Label"
                value={newShotLabel}
                onChange={(e) => setNewShotLabel(e.target.value)}
                placeholder="e.g., Scene 1 Opening Hook A-Roll"
              />
            </div>
            <div className="md:col-span-3">
              <Select
                label="Category"
                value={newShotCategory}
                options={Object.entries(CATEGORY_LABELS).map(([val, label]) => ({
                  value: val,
                  label,
                }))}
                onChange={(e) =>
                  setNewShotCategory(e.target.value as FootageChecklistItem['category'])
                }
              />
            </div>
            <div className="md:col-span-2">
              <Input
                label="Notes (Optional)"
                value={newShotNotes}
                onChange={(e) => setNewShotNotes(e.target.value)}
                placeholder="Take # / angle"
              />
            </div>
            <div className="md:col-span-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleAddShot}
                disabled={!newShotLabel.trim() || isSaving}
                className="w-full min-h-[36px]"
              >
                <Plus size={14} />
                <span>Add Shot</span>
              </Button>
            </div>
          </div>

          {checklist.length === 0 ? (
            <p className="text-xs text-ch-text-muted py-4 text-center">
              No shots added yet. Add checklist items above or upload raw footage files directly below.
            </p>
          ) : (
            <ul className="divide-y divide-ch-border border border-ch-border rounded-card overflow-hidden">
              {checklist.map((item) => (
                <li
                  key={item.id}
                  className="px-3 py-2.5 bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-semibold text-ch-text-primary">
                        {item.label}
                      </span>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-surface-muted border border-ch-border text-ch-text-secondary">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                    </div>
                    {item.notes && (
                      <p className="text-xs text-ch-text-secondary">{item.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCycleStatus(item.id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold border min-h-[32px]',
                        item.status === 'DONE'
                          ? 'bg-success/10 text-success border-success/30'
                          : item.status === 'RETAKE'
                            ? 'bg-warning/10 text-warning border-warning/30'
                            : 'bg-surface-muted text-ch-text-secondary border-ch-border',
                      )}
                    >
                      {item.status === 'DONE' && <CheckCircle2 size={13} />}
                      {item.status === 'RETAKE' && <RotateCcw size={13} />}
                      {item.status === 'MISSING' && <Circle size={13} />}
                      <span>
                        {item.status === 'DONE'
                          ? 'Done'
                          : item.status === 'RETAKE'
                            ? 'Retake Needed'
                            : 'Missing'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteItemId(item.id)}
                      className="p-1.5 rounded border border-ch-border text-ch-text-muted hover:text-danger hover:bg-danger/10"
                      aria-label={`Delete shot ${item.label}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteItemId)}
        onClose={() => setDeleteItemId(null)}
        onConfirm={handleDeleteShotConfirm}
        title="Remove Shot Item"
        description="Remove this item from the recording checklist?"
        confirmLabel="Remove"
        danger
      />
    </div>
  );
}

