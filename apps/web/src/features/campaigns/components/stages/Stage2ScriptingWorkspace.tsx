import React, { useState, useEffect } from 'react';
import {
  CampaignItem,
  CreateScriptVersionDto,
  Stage2ScriptingData,
  UpdateCampaignDto,
  UpdateScriptStatusDto,
} from '@corviin-hub/shared';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useToast } from '@/components/ui/Toast';
import {
  FileText,
  Save,
  ThumbsUp,
  RotateCcw,
  Plus,
  Lock,
} from 'lucide-react';
import { formatDateTime } from '../../campaignHelpers';

interface Stage2ScriptingWorkspaceProps {
  campaign: CampaignItem;
  currentActorId: string;
  currentActorName: string;
  onSaveCampaign: (dto: UpdateCampaignDto) => Promise<void>;
  onAddScriptVersion: (dto: CreateScriptVersionDto) => Promise<void>;
  onUpdateScriptStatus: (scriptId: string, dto: UpdateScriptStatusDto) => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  isSaving: boolean;
}

const LOCKED_COMING_SOON_SECTIONS: { title: string; subtitle: string }[] = [
  {
    title: 'Creative Concept',
    subtitle: 'Core creative idea, narrative angle, and storytelling approach',
  },
  {
    title: 'Target Audience',
    subtitle: 'Primary & secondary audience segments and watching context',
  },
  {
    title: 'Main Message',
    subtitle: 'Core takeaway, supporting talking points, and desired response',
  },
  {
    title: 'Scene-by-Scene Visual Plan',
    subtitle: 'Shot cards, visual direction, B-roll ideas, and framing cues',
  },
  {
    title: 'Editing & Sound',
    subtitle: 'Pacing, transitions, music mood, SFX, subtitles, and format',
  },
  {
    title: 'Caption',
    subtitle: 'Ready-to-publish post caption copy',
  },
  {
    title: 'CTA',
    subtitle: 'Call-to-action wording, action type, and destination URL',
  },
  {
    title: 'Hashtags',
    subtitle: 'Campaign hashtag set and copy helper',
  },
  {
    title: 'Research & Fact-Check Notes',
    subtitle: 'Verified statistics, source links, and compliance checks',
  },
];

function buildInitialScriptingData(campaign: CampaignItem): Stage2ScriptingData {
  const existing = campaign.scriptingData || {};
  const latestScript = campaign.scripts?.[campaign.scripts.length - 1];
  return {
    ...existing,
    fullScript: existing.fullScript || {
      scriptText: latestScript?.content || '',
      hook: latestScript?.hook || '',
    },
  };
}

export function Stage2ScriptingWorkspace({
  campaign,
  currentActorId,
  currentActorName,
  onSaveCampaign,
  onAddScriptVersion,
  onUpdateScriptStatus,
  onDirtyChange,
  isSaving,
}: Stage2ScriptingWorkspaceProps) {
  const { addToast } = useToast();
  const [finalTopic, setFinalTopic] = useState(campaign.finalTopic || '');
  const [data, setData] = useState<Stage2ScriptingData>(() =>
    buildInitialScriptingData(campaign),
  );
  const [revisionNote, setRevisionNote] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    setFinalTopic(campaign.finalTopic || '');
    setData(buildInitialScriptingData(campaign));
    setIsDirty(false);
    onDirtyChange(false);
  }, [campaign.id, campaign.updatedAt]);

  const updateFullScript = (
    patch: Partial<NonNullable<Stage2ScriptingData['fullScript']>>,
  ) => {
    setData((prev) => ({
      ...prev,
      fullScript: {
        ...prev.fullScript,
        ...patch,
      },
    }));
    if (!isDirty) {
      setIsDirty(true);
      onDirtyChange(true);
    }
  };

  const handleSaveScript = async () => {
    await onSaveCampaign({
      finalTopic: finalTopic.trim() || undefined,
      scriptingData: {
        ...data,
        fullScript: {
          ...data.fullScript,
          lastEditedAt: new Date().toISOString(),
          lastEditedBy: currentActorName,
        },
      },
    });
    setIsDirty(false);
    onDirtyChange(false);
  };

  const handleSaveNewRevision = async () => {
    const scriptText = data.fullScript?.scriptText?.trim();
    if (!scriptText) {
      addToast({ type: 'warning', message: 'Enter script content before saving a revision.' });
      return;
    }

    await handleSaveScript();

    await onAddScriptVersion({
      content: scriptText,
      hook: data.fullScript?.hook?.trim() || undefined,
      revisionNote: revisionNote.trim() || 'Updated full script revision',
      authorId: currentActorId,
      authorName: currentActorName,
    });
    setRevisionNote('');
  };

  const latestScript = campaign.scripts?.[campaign.scripts.length - 1];
  const isScriptApproved =
    Boolean(campaign.scriptApproved) ||
    Boolean(campaign.scripts?.some((s) => s.status === 'APPROVED'));

  return (
    <div className="space-y-4">
      {/* Stage 2 Full Script Workspace (Focused) */}
      <Card>
        <CardHeader className="flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText size={16} className="text-accent shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-ch-text-primary">
                  Stage 2 — Full Script
                </h2>
                <StatusBadge
                  type={isScriptApproved ? 'success' : 'warning'}
                  label={isScriptApproved ? 'Script Approved' : 'Approval Pending'}
                />
              </div>
              <p className="text-xs text-ch-text-secondary">
                Write and approve the campaign script. Extra planning sections are locked as Coming Soon until needed.
              </p>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            variant="primary"
            loading={isSaving}
            onClick={handleSaveScript}
            className="shrink-0"
          >
            <Save size={14} />
            <span>Save Full Script</span>
          </Button>
        </CardHeader>

        <CardBody className="space-y-4">
          <Input
            label="Final Confirmed Topic / Headline"
            value={finalTopic}
            onChange={(e) => {
              setFinalTopic(e.target.value);
              if (!isDirty) {
                setIsDirty(true);
                onDirtyChange(true);
              }
            }}
            placeholder="Confirm the locked campaign topic before writing the script"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input
              label="Opening Hook (First 5–10 Seconds)"
              value={data.fullScript?.hook || ''}
              onChange={(e) => updateFullScript({ hook: e.target.value })}
              placeholder="Attention-grabbing opening line or question"
            />
            <Input
              label="Closing / Outro Line"
              value={data.fullScript?.outro || ''}
              onChange={(e) => updateFullScript({ outro: e.target.value })}
              placeholder="Wrap-up transition into CTA"
            />
          </div>

          <Textarea
            label="Full Script Body (Use [Narrator], [Host], or [VO] labels for speakers)"
            rows={12}
            className="font-mono text-xs sm:text-sm leading-relaxed"
            value={data.fullScript?.scriptText || ''}
            onChange={(e) => updateFullScript({ scriptText: e.target.value })}
            placeholder={`[Host]: Welcome back to Corviin...\n[VO]: Here is how operations teams cut turnaround time by 40%...`}
          />

          <Input
            label="Delivery / Speaker Notes"
            value={data.fullScript?.speakerNotes || ''}
            onChange={(e) => updateFullScript({ speakerNotes: e.target.value })}
            placeholder="Emphasis cues, pause markers, or pronunciation notes"
          />

          {/* Script Versioning & Official Approval Bar */}
          <div className="p-3 rounded-card border border-ch-border bg-surface-muted/40 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex-1">
                <Input
                  label="Save Script Revision Snapshot"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="Revision summary (e.g., Tightened hook + updated stats)"
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleSaveNewRevision}
                disabled={isSaving || !data.fullScript?.scriptText?.trim()}
                className="min-h-[36px]"
              >
                <Plus size={14} />
                <span>Save New Revision</span>
              </Button>
            </div>

            {campaign.scripts && campaign.scripts.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-ch-border">
                <p className="text-xs font-semibold text-ch-text-secondary">
                  Saved Revisions ({campaign.scripts.length})
                </p>
                <div className="space-y-2">
                  {campaign.scripts
                    .slice()
                    .reverse()
                    .map((scr) => (
                      <div
                        key={scr.id}
                        className="p-2.5 rounded-control border border-ch-border bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-ch-text-primary">
                              Version v{scr.versionNumber}
                            </span>
                            <StatusBadge
                              type={
                                scr.status === 'APPROVED'
                                  ? 'success'
                                  : scr.status === 'CHANGES_REQUESTED'
                                    ? 'warning'
                                    : 'neutral'
                              }
                              label={
                                scr.status === 'APPROVED'
                                  ? 'Approved'
                                  : scr.status === 'CHANGES_REQUESTED'
                                    ? 'Changes Requested'
                                    : 'Draft'
                              }
                            />
                            <span className="text-[11px] text-ch-text-muted">
                              {scr.authorName} • {formatDateTime(scr.timestamp)}
                            </span>
                          </div>
                          {scr.feedback && (
                            <p className="text-xs text-ch-text-secondary">
                              Reviewer note: {scr.feedback}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              updateFullScript({
                                scriptText: scr.content,
                                hook: scr.hook || data.fullScript?.hook,
                              })
                            }
                          >
                            Load
                          </Button>
                          {scr.status !== 'APPROVED' && (
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              onClick={() =>
                                onUpdateScriptStatus(scr.id, {
                                  status: 'APPROVED',
                                  feedback:
                                    reviewFeedback.trim() || 'Script approved for recording',
                                  actorId: currentActorId,
                                  actorName: currentActorName,
                                })
                              }
                            >
                              <ThumbsUp size={12} />
                              <span>Approve</span>
                            </Button>
                          )}
                          {scr.status !== 'CHANGES_REQUESTED' && (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                onUpdateScriptStatus(scr.id, {
                                  status: 'CHANGES_REQUESTED',
                                  feedback:
                                    reviewFeedback.trim() || 'Changes requested on draft',
                                  actorId: currentActorId,
                                  actorName: currentActorName,
                                })
                              }
                            >
                              <RotateCcw size={12} />
                              <span>Request Changes</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
                {latestScript && latestScript.status !== 'APPROVED' && (
                  <Input
                    label="Reviewer Feedback Note (Optional before Approving / Requesting Changes)"
                    value={reviewFeedback}
                    onChange={(e) => setReviewFeedback(e.target.value)}
                    placeholder="Enter script review feedback"
                  />
                )}
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      {/* Locked Future Planning Sections (Coming Soon) */}
      <Card muted>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Lock size={15} className="text-ch-text-muted shrink-0" />
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-ch-text-primary">
                Additional Planning Tools — Coming Soon
              </h3>
              <p className="text-xs text-ch-text-secondary">
                Locked for now to keep scripting simple. These modules can be unlocked anytime later.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardBody className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {LOCKED_COMING_SOON_SECTIONS.map((sec) => (
            <div
              key={sec.title}
              aria-disabled="true"
              className="p-3 rounded-control border border-ch-border bg-surface/60 opacity-75 flex items-start justify-between gap-2 select-none"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ch-text-primary flex items-center gap-1.5">
                  <Lock size={12} className="text-ch-text-muted shrink-0" />
                  <span className="truncate">{sec.title}</span>
                </p>
                <p className="text-[11px] text-ch-text-muted mt-0.5 line-clamp-2">
                  {sec.subtitle}
                </p>
              </div>
              <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-surface-muted border border-ch-border text-ch-text-muted shrink-0">
                Coming Soon
              </span>
            </div>
          ))}
        </CardBody>
      </Card>
    </div>
  );
}
