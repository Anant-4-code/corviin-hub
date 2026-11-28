import React, { useState, useEffect } from 'react';
import {
  CampaignItem,
  CampaignPerformanceMetrics,
  ContentStatus,
  Profile,
  PublishChecklistState,
  UpdateCampaignDto,
} from '@corviin-hub/shared';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useToast } from '@/components/ui/Toast';
import {
  Rocket,
  ExternalLink,
  Copy,
  CheckCircle2,
  Save,
  BarChart3,
} from 'lucide-react';
import { getReadablePlatform, formatShortDate } from '../../campaignHelpers';

interface Stage5PostingWorkspaceProps {
  campaign: CampaignItem;
  profiles: Profile[];
  onSaveCampaign: (dto: UpdateCampaignDto) => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  isSaving: boolean;
}

const CHECKLIST_LABELS: { key: keyof PublishChecklistState; label: string }[] = [
  { key: 'finalAssetConfirmed', label: 'Final approved asset verified' },
  { key: 'captionReady', label: 'Caption copied and formatted' },
  { key: 'ctaVerified', label: 'CTA wording and destination link checked' },
  { key: 'hashtagsReady', label: 'Hashtags added' },
  { key: 'linkAdded', label: 'Live published URL saved' },
];

export function Stage5PostingWorkspace({
  campaign,
  profiles,
  onSaveCampaign,
  onDirtyChange,
  isSaving,
}: Stage5PostingWorkspaceProps) {
  const { addToast } = useToast();
  const [scheduledDate, setScheduledDate] = useState(
    campaign.scheduledDate ? campaign.scheduledDate.slice(0, 10) : '',
  );
  const [publicUrl, setPublicUrl] = useState(campaign.publicUrl || '');
  const [publishedProofUrl, setPublishedProofUrl] = useState(
    campaign.publishedProofUrl || '',
  );
  const [publishingOwnerId, setPublishingOwnerId] = useState(
    campaign.publishingOwnerId || campaign.ownerId,
  );
  const [publishingNotes, setPublishingNotes] = useState(campaign.publishingNotes || '');
  const [performanceNotes, setPerformanceNotes] = useState(
    campaign.performanceNotes || '',
  );
  const [checklist, setChecklist] = useState<PublishChecklistState>(
    campaign.publishChecklist || {},
  );
  const [metrics, setMetrics] = useState<CampaignPerformanceMetrics>(
    campaign.campaignMetrics || {},
  );
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    setScheduledDate(campaign.scheduledDate ? campaign.scheduledDate.slice(0, 10) : '');
    setPublicUrl(campaign.publicUrl || '');
    setPublishedProofUrl(campaign.publishedProofUrl || '');
    setPublishingOwnerId(campaign.publishingOwnerId || campaign.ownerId);
    setPublishingNotes(campaign.publishingNotes || '');
    setPerformanceNotes(campaign.performanceNotes || '');
    setChecklist(campaign.publishChecklist || {});
    setMetrics(campaign.campaignMetrics || {});
    setIsDirty(false);
    onDirtyChange(false);
  }, [campaign.id, campaign.updatedAt]);

  const markDirty = () => {
    if (!isDirty) {
      setIsDirty(true);
      onDirtyChange(true);
    }
  };

  const buildPayload = (): UpdateCampaignDto => ({
    scheduledDate: scheduledDate ? new Date(scheduledDate).toISOString() : undefined,
    publicUrl: publicUrl.trim() || undefined,
    publishedProofUrl: publishedProofUrl.trim() || undefined,
    publishingOwnerId: publishingOwnerId || undefined,
    publishingNotes: publishingNotes.trim() || undefined,
    performanceNotes: performanceNotes.trim() || undefined,
    publishChecklist: checklist,
    campaignMetrics: metrics,
  });

  const handleSave = async () => {
    await onSaveCampaign(buildPayload());
    setIsDirty(false);
    onDirtyChange(false);
  };

  const handleMarkPublished = async () => {
    await onSaveCampaign({
      ...buildPayload(),
      status: ContentStatus.PUBLISHED,
      publishChecklist: { ...checklist, linkAdded: Boolean(publicUrl.trim()) || checklist.linkAdded },
    });
    setIsDirty(false);
    onDirtyChange(false);
  };

  const handleMarkCompleted = async () => {
    await onSaveCampaign({
      ...buildPayload(),
      status: ContentStatus.PUBLISHED,
      completionDate: new Date().toISOString(),
    });
    setIsDirty(false);
    onDirtyChange(false);
  };

  const handleCopy = async (label: string, value?: string) => {
    if (!value?.trim()) {
      addToast({ type: 'info', message: `${label} is empty.` });
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      addToast({ type: 'success', message: `${label} copied.` });
    } catch {
      addToast({ type: 'warning', message: `Copy failed — select and copy ${label} manually.` });
    }
  };

  const captionFromStage2 =
    campaign.scriptingData?.captionText ||
    campaign.scripts?.[campaign.scripts.length - 1]?.caption ||
    '';
  const ctaFromStage2 =
    campaign.scriptingData?.ctaPlan?.ctaText ||
    campaign.scripts?.[campaign.scripts.length - 1]?.cta ||
    '';
  const hashtagsFromStage2 =
    campaign.scriptingData?.hashtagsText ||
    campaign.scripts?.[campaign.scripts.length - 1]?.hashtags?.join(' ') ||
    '';

  const isPublished = campaign.status === ContentStatus.PUBLISHED;
  const isCompleted = Boolean(campaign.completionDate);

  const memberOptions = profiles.map((p) => ({
    value: p.id,
    label: p.displayName,
  }));

  const updateNumberMetric = (key: keyof CampaignPerformanceMetrics, raw: string) => {
    const parsed = raw === '' ? undefined : Number(raw);
    setMetrics((prev) => ({
      ...prev,
      [key]: Number.isNaN(parsed) ? undefined : parsed,
    }));
    markDirty();
  };

  return (
    <div className="space-y-4">
      {/* Publish Controls & Status */}
      <Card>
        <CardHeader className="flex-wrap">
          <div className="flex items-center gap-2">
            <Rocket size={16} className="text-accent shrink-0" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-ch-text-primary">
                  Stage 5 — Posting & Completion
                </h2>
                <StatusBadge
                  type={isCompleted || isPublished ? 'success' : 'info'}
                  label={
                    isCompleted
                      ? 'Completed'
                      : isPublished
                        ? 'Published'
                        : 'Ready to Publish'
                  }
                />
              </div>
              <p className="text-xs text-ch-text-secondary">
                Platform: {getReadablePlatform(campaign.platform)}
                {campaign.completionDate &&
                  ` • Completed on ${formatShortDate(campaign.completionDate)}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <Button type="button" size="sm" variant="secondary" loading={isSaving} onClick={handleSave}>
              <Save size={14} />
              <span>Save Posting Info</span>
            </Button>
            {!isPublished && (
              <Button
                type="button"
                size="sm"
                variant="primary"
                loading={isSaving}
                onClick={handleMarkPublished}
              >
                <CheckCircle2 size={14} />
                <span>Mark as Published</span>
              </Button>
            )}
            {!isCompleted && (
              <Button
                type="button"
                size="sm"
                variant={isPublished ? 'primary' : 'outline'}
                loading={isSaving}
                onClick={handleMarkCompleted}
              >
                <CheckCircle2 size={14} />
                <span>Mark Campaign Completed</span>
              </Button>
            )}
          </div>
        </CardHeader>

        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Scheduled Publish Date"
              type="date"
              value={scheduledDate}
              onChange={(e) => {
                setScheduledDate(e.target.value);
                markDirty();
              }}
            />
            <Select
              label="Publishing Owner"
              value={publishingOwnerId}
              options={
                memberOptions.length > 0
                  ? memberOptions
                  : [{ value: publishingOwnerId, label: publishingOwnerId }]
              }
              onChange={(e) => {
                setPublishingOwnerId(e.target.value);
                markDirty();
              }}
            />
            <Input
              label="Final Published Post URL"
              value={publicUrl}
              onChange={(e) => {
                setPublicUrl(e.target.value);
                markDirty();
              }}
              placeholder="https://youtube.com/watch?v=..."
            />
          </div>

          {publicUrl.trim() && (
            <div className="flex items-center justify-between px-3 py-2 rounded-control border border-ch-border bg-surface-muted/40 text-xs">
              <span className="text-ch-text-secondary truncate">
                Live link: <strong className="text-ch-text-primary">{publicUrl}</strong>
              </span>
              <a
                href={publicUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent font-semibold hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>Open Live Post</span>
                <ExternalLink size={12} />
              </a>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Screenshot / Archive Proof Link (Optional)"
              value={publishedProofUrl}
              onChange={(e) => {
                setPublishedProofUrl(e.target.value);
                markDirty();
              }}
              placeholder="Optional proof URL or link to screenshot"
            />
            <Input
              label="Publishing Notes"
              value={publishingNotes}
              onChange={(e) => {
                setPublishingNotes(e.target.value);
                markDirty();
              }}
              placeholder="Pinned comment, UTM tracking tag, or cross-post schedule"
            />
          </div>

          {/* Pre-publish Checklist */}
          <div className="pt-2 border-t border-ch-border space-y-2">
            <p className="text-xs font-bold text-ch-text-primary uppercase tracking-wide">
              Post-Publish Verification Checklist
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {CHECKLIST_LABELS.map((item) => {
                const checked = Boolean(checklist[item.key]);
                return (
                  <label
                    key={item.key}
                    className="flex items-center gap-2 p-2.5 rounded-control border border-ch-border bg-surface-muted/30 cursor-pointer text-xs text-ch-text-primary"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setChecklist((prev) => ({
                          ...prev,
                          [item.key]: e.target.checked,
                        }));
                        markDirty();
                      }}
                      className="rounded border-ch-border"
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Auto-Pulled Publish Copy Pack from Stage 2 */}
      <Card>
        <CardHeader>
          <div>
            <h3 className="text-sm font-bold text-ch-text-primary">
              Ready-to-Publish Copy Pack (Synced from Stage 2)
            </h3>
            <p className="text-xs text-ch-text-secondary">
              Copy approved caption, CTA, and hashtags straight into the publishing platform.
            </p>
          </div>
        </CardHeader>
        <CardBody className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3 rounded-control border border-ch-border bg-surface-muted/30 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-ch-text-primary">Caption</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleCopy('Caption', captionFromStage2)}
              >
                <Copy size={12} />
                <span>Copy</span>
              </Button>
            </div>
            <p className="text-xs text-ch-text-secondary whitespace-pre-wrap break-words max-h-28 overflow-y-auto">
              {captionFromStage2 || 'No caption written in Stage 2 yet.'}
            </p>
          </div>

          <div className="p-3 rounded-control border border-ch-border bg-surface-muted/30 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-ch-text-primary">Call to Action</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleCopy('CTA', ctaFromStage2)}
              >
                <Copy size={12} />
                <span>Copy</span>
              </Button>
            </div>
            <p className="text-xs text-ch-text-secondary break-words">
              {ctaFromStage2 || 'No CTA entered in Stage 2 yet.'}
            </p>
            {campaign.scriptingData?.ctaPlan?.destinationLink && (
              <p className="text-[11px] text-accent truncate">
                {campaign.scriptingData.ctaPlan.destinationLink}
              </p>
            )}
          </div>

          <div className="p-3 rounded-control border border-ch-border bg-surface-muted/30 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-ch-text-primary">Hashtags</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleCopy('Hashtags', hashtagsFromStage2)}
              >
                <Copy size={12} />
                <span>Copy</span>
              </Button>
            </div>
            <p className="text-xs text-accent break-words">
              {hashtagsFromStage2 || 'No hashtags set in Stage 2 yet.'}
            </p>
          </div>
        </CardBody>
      </Card>

      {/* Optional Performance Metrics & Post-Mortem */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <BarChart3 size={16} className="text-ch-text-secondary" />
            <div>
              <h3 className="text-sm font-bold text-ch-text-primary">
                Optional Performance Metrics & Learnings
              </h3>
              <p className="text-xs text-ch-text-secondary">
                All fields are optional — log manually observed results when available.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardBody className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <Input
              label="Views"
              type="number"
              min={0}
              value={metrics.views ?? ''}
              onChange={(e) => updateNumberMetric('views', e.target.value)}
            />
            <Input
              label="Reach"
              type="number"
              min={0}
              value={metrics.reach ?? ''}
              onChange={(e) => updateNumberMetric('reach', e.target.value)}
            />
            <Input
              label="Likes"
              type="number"
              min={0}
              value={metrics.likes ?? ''}
              onChange={(e) => updateNumberMetric('likes', e.target.value)}
            />
            <Input
              label="Comments"
              type="number"
              min={0}
              value={metrics.comments ?? ''}
              onChange={(e) => updateNumberMetric('comments', e.target.value)}
            />
            <Input
              label="Shares"
              type="number"
              min={0}
              value={metrics.shares ?? ''}
              onChange={(e) => updateNumberMetric('shares', e.target.value)}
            />
            <Input
              label="Saves"
              type="number"
              min={0}
              value={metrics.saves ?? ''}
              onChange={(e) => updateNumberMetric('saves', e.target.value)}
            />
            <Input
              label="Enquiries"
              type="number"
              min={0}
              value={metrics.enquiries ?? ''}
              onChange={(e) => updateNumberMetric('enquiries', e.target.value)}
            />
          </div>

          <Textarea
            label="Campaign Summary & Key Learnings"
            rows={2}
            value={performanceNotes}
            onChange={(e) => {
              setPerformanceNotes(e.target.value);
              markDirty();
            }}
            placeholder="Summarize audience reception, top takeaway, and recommendations for next campaign"
          />
        </CardBody>
      </Card>
    </div>
  );
}

