import React, { useState, useEffect } from 'react';
import {
  CampaignItem,
  EditingRevisionItem,
  EditingRevisionStatus,
  Profile,
  UpdateCampaignDto,
} from '@corviin-hub/shared';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ConfirmDialog } from '@/components/ui/Dialog';
import {
  Film,
  Plus,
  CheckCircle2,
  Trash2,
  Save,
} from 'lucide-react';
import { formatDateTime } from '../../campaignHelpers';

interface Stage4EditingWorkspaceProps {
  campaign: CampaignItem;
  profiles: Profile[];
  currentActorName: string;
  onSaveCampaign: (dto: UpdateCampaignDto) => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  isSaving: boolean;
}

const REVISION_STATUS_OPTIONS: { value: EditingRevisionStatus; label: string }[] = [
  { value: 'PENDING_REVIEW', label: 'Pending Review' },
  { value: 'CHANGES_REQUESTED', label: 'Changes Requested' },
  { value: 'APPROVED', label: 'Approved' },
];

export function Stage4EditingWorkspace({
  campaign,
  profiles,
  currentActorName,
  onSaveCampaign,
  onDirtyChange,
  isSaving,
}: Stage4EditingWorkspaceProps) {
  const [editorId, setEditorId] = useState(campaign.editorId || '');
  const [aspectRatio, setAspectRatio] = useState(
    campaign.aspectRatio || campaign.scriptingData?.editingSound?.aspectRatio || '16:9',
  );
  const [editingInstructions, setEditingInstructions] = useState(
    campaign.editingInstructions || '',
  );
  const [finalAssetApproved, setFinalAssetApproved] = useState(
    Boolean(campaign.finalAssetApproved),
  );
  const [revisions, setRevisions] = useState<EditingRevisionItem[]>(
    campaign.editingRevisions || [],
  );

  const [newVersionLabel, setNewVersionLabel] = useState('');
  const [newFileName, setNewFileName] = useState('');
  const [newEditorNote, setNewEditorNote] = useState('');
  const [deleteRevId, setDeleteRevId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    setEditorId(campaign.editorId || '');
    setAspectRatio(
      campaign.aspectRatio || campaign.scriptingData?.editingSound?.aspectRatio || '16:9',
    );
    setEditingInstructions(campaign.editingInstructions || '');
    setFinalAssetApproved(Boolean(campaign.finalAssetApproved));
    setRevisions(campaign.editingRevisions || []);
    setIsDirty(false);
    onDirtyChange(false);
  }, [campaign.id, campaign.updatedAt]);

  const markDirty = () => {
    if (!isDirty) {
      setIsDirty(true);
      onDirtyChange(true);
    }
  };

  const handleSave = async () => {
    await onSaveCampaign({
      editorId: editorId || undefined,
      aspectRatio,
      editingInstructions: editingInstructions.trim() || undefined,
      finalAssetApproved,
      editingRevisions: revisions,
    });
    setIsDirty(false);
    onDirtyChange(false);
  };

  const handleAddRevision = async () => {
    if (!newVersionLabel.trim() && !newFileName.trim()) return;
    const rev: EditingRevisionItem = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      versionLabel: newVersionLabel.trim() || `Cut v${revisions.length + 1}`,
      fileName: newFileName.trim() || `Edit_v${revisions.length + 1}.mp4`,
      uploadedBy: currentActorName,
      uploadedAt: new Date().toISOString(),
      editorNote: newEditorNote.trim() || undefined,
      status: 'PENDING_REVIEW',
    };
    const next = [rev, ...revisions];
    setRevisions(next);
    setNewVersionLabel('');
    setNewFileName('');
    setNewEditorNote('');
    await onSaveCampaign({ editingRevisions: next });
  };

  const handleRevisionUpdate = async (
    id: string,
    patch: Partial<EditingRevisionItem>,
  ) => {
    const next = revisions.map((r) => (r.id === id ? { ...r, ...patch } : r));
    setRevisions(next);
    const anyApproved = next.some((r) => r.status === 'APPROVED');
    const nextFinal = patch.status === 'APPROVED' ? true : finalAssetApproved || anyApproved;
    setFinalAssetApproved(nextFinal);
    await onSaveCampaign({
      editingRevisions: next,
      finalAssetApproved: nextFinal,
    });
  };

  const handleDeleteRevConfirm = async () => {
    if (!deleteRevId) return;
    const next = revisions.filter((r) => r.id !== deleteRevId);
    setRevisions(next);
    setDeleteRevId(null);
    await onSaveCampaign({ editingRevisions: next });
  };

  const hasApprovedAssetFile = Boolean(
    campaign.assetLinks?.some(
      (a) => a.isFinalApproved || a.category === 'FINAL_APPROVED',
    ),
  );
  const overallFinalApproved = finalAssetApproved || hasApprovedAssetFile;

  const editorOptions = [
    { value: '', label: 'Unassigned' },
    ...profiles.map((p) => ({ value: p.id, label: p.displayName })),
  ];

  return (
    <div className="space-y-4">
      {/* Editing Brief & Approval Header */}
      <Card>
        <CardHeader className="flex-wrap">
          <div className="flex items-center gap-2">
            <Film size={16} className="text-accent shrink-0" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-ch-text-primary">
                  Stage 4 — Editing & Final Asset Review
                </h2>
                <StatusBadge
                  type={overallFinalApproved ? 'success' : 'warning'}
                  label={
                    overallFinalApproved ? 'Final Asset Approved' : 'Final Approval Needed'
                  }
                />
              </div>
              <p className="text-xs text-ch-text-secondary">
                Assign the editor, review draft cuts, and approve the final export before publishing.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant={finalAssetApproved ? 'secondary' : 'outline'}
              onClick={() => {
                setFinalAssetApproved((p) => !p);
                markDirty();
              }}
            >
              <CheckCircle2 size={14} className={finalAssetApproved ? 'text-success' : ''} />
              <span>
                {finalAssetApproved ? 'Marked Final Approved' : 'Mark Final Approved'}
              </span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              loading={isSaving}
              onClick={handleSave}
            >
              <Save size={14} />
              <span>Save Editing Info</span>
            </Button>
          </div>
        </CardHeader>

        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Assigned Editor"
              value={editorId}
              options={editorOptions}
              onChange={(e) => {
                setEditorId(e.target.value);
                markDirty();
              }}
            />
            <Select
              label="Delivery Aspect Ratio"
              value={aspectRatio}
              options={[
                { value: '16:9', label: '16:9 Landscape' },
                { value: '9:16', label: '9:16 Vertical (Reels/Shorts)' },
                { value: '1:1', label: '1:1 Square' },
                { value: '4:5', label: '4:5 Portrait' },
              ]}
              onChange={(e) => {
                setAspectRatio(e.target.value);
                markDirty();
              }}
            />
          </div>

          <Textarea
            label="Editing Instructions & Cut Guidelines"
            rows={3}
            value={editingInstructions}
            onChange={(e) => {
              setEditingInstructions(e.target.value);
              markDirty();
            }}
            placeholder="Summarize motion graphics overlays, audio balance targets, intro/outro branding, and subtitle formatting"
          />
        </CardBody>
      </Card>

      {/* Editing Revisions */}
      <Card>
        <CardHeader>
          <div>
            <h3 className="text-sm font-bold text-ch-text-primary">
              Editing Revisions & Review Rounds ({revisions.length})
            </h3>
            <p className="text-xs text-ch-text-secondary">
              Log each edit cut (`v1`, `v2`), capture reviewer feedback, and mark approved cuts.
            </p>
          </div>
        </CardHeader>

        <CardBody className="space-y-4">
          <div className="p-3 rounded-card border border-ch-border bg-surface-muted/40 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
            <div className="md:col-span-3">
              <Input
                label="Version Label"
                value={newVersionLabel}
                onChange={(e) => setNewVersionLabel(e.target.value)}
                placeholder="e.g., Cut v1"
              />
            </div>
            <div className="md:col-span-4">
              <Input
                label="Deliverable Filename"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="e.g., Campaign_RoughCut_v1.mp4"
              />
            </div>
            <div className="md:col-span-3">
              <Input
                label="Editor Note"
                value={newEditorNote}
                onChange={(e) => setNewEditorNote(e.target.value)}
                placeholder="What changed in this cut"
              />
            </div>
            <div className="md:col-span-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleAddRevision}
                disabled={(!newVersionLabel.trim() && !newFileName.trim()) || isSaving}
                className="w-full min-h-[36px]"
              >
                <Plus size={14} />
                <span>Log Revision</span>
              </Button>
            </div>
          </div>

          {revisions.length === 0 ? (
            <p className="text-xs text-ch-text-muted py-4 text-center">
              No edit revisions logged yet. Log a revision above or upload draft/final edits below.
            </p>
          ) : (
            <div className="space-y-2.5">
              {revisions.map((rev) => (
                <div
                  key={rev.id}
                  className="p-3 rounded-card border border-ch-border bg-surface space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-ch-text-primary">
                          {rev.versionLabel}
                        </span>
                        <span className="text-xs font-mono text-ch-text-secondary truncate">
                          {rev.fileName}
                        </span>
                        <StatusBadge
                          type={
                            rev.status === 'APPROVED'
                              ? 'success'
                              : rev.status === 'CHANGES_REQUESTED'
                                ? 'warning'
                                : 'info'
                          }
                          label={
                            REVISION_STATUS_OPTIONS.find((o) => o.value === rev.status)
                              ?.label || 'Pending Review'
                          }
                        />
                      </div>
                      <p className="text-[11px] text-ch-text-muted mt-0.5">
                        Uploaded by {rev.uploadedBy} • {formatDateTime(rev.uploadedAt)}
                      </p>
                      {rev.editorNote && (
                        <p className="text-xs text-ch-text-secondary mt-1">
                          Editor note: {rev.editorNote}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label={`Review status for ${rev.versionLabel}`}
                        value={rev.status}
                        onChange={(e) =>
                          handleRevisionUpdate(rev.id, {
                            status: e.target.value as EditingRevisionStatus,
                          })
                        }
                        className="h-8 rounded-control border border-ch-border bg-surface px-2 text-xs text-ch-text-primary focus:outline-none focus:border-accent"
                      >
                        {REVISION_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setDeleteRevId(rev.id)}
                        className="p-1.5 rounded border border-ch-border text-ch-text-muted hover:text-danger hover:bg-danger/10"
                        aria-label={`Remove revision ${rev.versionLabel}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <Input
                    label="Reviewer Feedback"
                    value={rev.reviewerFeedback || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRevisions((prev) =>
                        prev.map((item) =>
                          item.id === rev.id ? { ...item, reviewerFeedback: val } : item,
                        ),
                      );
                      markDirty();
                    }}
                    placeholder="Timestamp notes or final sign-off comments (click Save Editing Info to persist)"
                  />
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteRevId)}
        onClose={() => setDeleteRevId(null)}
        onConfirm={handleDeleteRevConfirm}
        title="Delete Editing Revision"
        description="Remove this revision entry from Stage 4?"
        confirmLabel="Remove"
        danger
      />
    </div>
  );
}

