import React, { useState } from 'react';
import {
  ResearchFactCheckItem,
  ResearchVerificationStatus,
} from '@corviin-hub/shared';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Plus, Trash2, ExternalLink, ShieldCheck } from 'lucide-react';

interface ResearchFactCheckListProps {
  items: ResearchFactCheckItem[];
  onChange: (nextItems: ResearchFactCheckItem[]) => void;
  currentActorName: string;
}

const VERIFICATION_OPTIONS: { value: ResearchVerificationStatus; label: string }[] = [
  { value: 'NOT_CHECKED', label: 'Not Checked' },
  { value: 'NEEDS_VERIFICATION', label: 'Needs Verification' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'REJECTED', label: 'Rejected / Do Not Use' },
];

const SOURCE_TYPE_OPTIONS = [
  { value: 'Internal Doc', label: 'Internal Doc' },
  { value: 'Article / Study', label: 'Article / Study' },
  { value: 'Government / Official', label: 'Government / Official' },
  { value: 'Product Data', label: 'Product / CRM Data' },
  { value: 'Other', label: 'Other' },
];

function getStatusBadgeType(
  status: ResearchVerificationStatus,
): 'success' | 'warning' | 'danger' | 'neutral' {
  switch (status) {
    case 'VERIFIED':
      return 'success';
    case 'NEEDS_VERIFICATION':
      return 'warning';
    case 'REJECTED':
      return 'danger';
    default:
      return 'neutral';
  }
}

function getStatusLabel(status: ResearchVerificationStatus): string {
  return VERIFICATION_OPTIONS.find((o) => o.value === status)?.label || 'Not Checked';
}

export function ResearchFactCheckList({
  items,
  onChange,
  currentActorName,
}: ResearchFactCheckListProps) {
  const [topicOrClaim, setTopicOrClaim] = useState('');
  const [sourceTitle, setSourceTitle] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceType, setSourceType] = useState('Internal Doc');
  const [notes, setNotes] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleAdd = () => {
    if (!topicOrClaim.trim()) return;
    const item: ResearchFactCheckItem = {
      id: `rf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      topicOrClaim: topicOrClaim.trim(),
      sourceTitle: sourceTitle.trim() || undefined,
      sourceUrl: sourceUrl.trim() || undefined,
      sourceType,
      verificationStatus: 'NOT_CHECKED',
      notes: notes.trim() || undefined,
    };
    onChange([...items, item]);
    setTopicOrClaim('');
    setSourceTitle('');
    setSourceUrl('');
    setNotes('');
  };

  const handleStatusChange = (id: string, status: ResearchVerificationStatus) => {
    const now = new Date().toISOString().slice(0, 10);
    onChange(
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              verificationStatus: status,
              verifiedBy: status === 'VERIFIED' || status === 'REJECTED' ? currentActorName : item.verifiedBy,
              verifiedAt: status === 'VERIFIED' || status === 'REJECTED' ? now : item.verifiedAt,
            }
          : item,
      ),
    );
  };

  const handleDeleteConfirm = () => {
    if (!deleteId) return;
    onChange(items.filter((i) => i.id !== deleteId));
    setDeleteId(null);
  };

  return (
    <div className="space-y-4">
      {/* Add Claim / Research Entry */}
      <div className="p-3 rounded-card border border-ch-border bg-surface-muted/40 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input
            label="Claim / Statistic / Topic"
            value={topicOrClaim}
            onChange={(e) => setTopicOrClaim(e.target.value)}
            placeholder="e.g., 42% faster response time across verified buyers"
          />
          <Input
            label="Source Title or Citation"
            value={sourceTitle}
            onChange={(e) => setSourceTitle(e.target.value)}
            placeholder="e.g., Q3 Operations Benchmark Sheet"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <Input
            label="Source URL (Optional)"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://..."
          />
          <Select
            label="Source Type"
            value={sourceType}
            options={SOURCE_TYPE_OPTIONS}
            onChange={(e) => setSourceType(e.target.value)}
          />
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                label="Verification Note"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Context or disclaimer"
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleAdd}
              disabled={!topicOrClaim.trim()}
              className="mt-6 min-h-[36px] shrink-0"
            >
              <Plus size={14} />
              <span>Add Claim</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Claims List */}
      {items.length === 0 ? (
        <div className="p-5 rounded-card border border-dashed border-ch-border text-center text-xs text-ch-text-muted space-y-1">
          <ShieldCheck size={18} className="mx-auto opacity-60" />
          <p className="font-medium text-ch-text-secondary">
            No research or fact-check entries added yet.
          </p>
          <p>Log claims, figures, and source references to keep scripted statements accurate.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-card border border-ch-border bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    type={getStatusBadgeType(item.verificationStatus)}
                    label={getStatusLabel(item.verificationStatus)}
                  />
                  {item.sourceType && (
                    <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-surface-muted border border-ch-border text-ch-text-secondary">
                      {item.sourceType}
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm font-semibold text-ch-text-primary break-words">
                  {item.topicOrClaim}
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ch-text-secondary">
                  {item.sourceTitle && <span>Source: {item.sourceTitle}</span>}
                  {item.sourceUrl && (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent hover:underline inline-flex items-center gap-1"
                    >
                      <ExternalLink size={11} />
                      <span>Open Reference</span>
                    </a>
                  )}
                  {item.verifiedBy && (
                    <span>
                      Checked by {item.verifiedBy}
                      {item.verifiedAt ? ` on ${item.verifiedAt}` : ''}
                    </span>
                  )}
                </div>

                {item.notes && (
                  <p className="text-xs text-ch-text-secondary">{item.notes}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  aria-label={`Verification status for ${item.topicOrClaim}`}
                  value={item.verificationStatus}
                  onChange={(e) =>
                    handleStatusChange(item.id, e.target.value as ResearchVerificationStatus)
                  }
                  className="h-8 rounded-control border border-ch-border bg-surface px-2 text-xs text-ch-text-primary focus:outline-none focus:border-accent"
                >
                  {VERIFICATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setDeleteId(item.id)}
                  className="p-1.5 rounded border border-ch-border text-ch-text-muted hover:text-danger hover:bg-danger/10"
                  aria-label={`Remove claim ${item.topicOrClaim}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDeleteConfirm}
        title="Remove Fact-Check Entry"
        description="Remove this research claim from Stage 2 notes?"
        confirmLabel="Remove"
        danger
      />
    </div>
  );
}

