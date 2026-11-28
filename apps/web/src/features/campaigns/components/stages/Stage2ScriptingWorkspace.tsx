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
import { Select } from '@/components/ui/Select';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useToast } from '@/components/ui/Toast';
import {
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  Circle,
  Copy,
  FileText,
  Save,
  ThumbsUp,
  RotateCcw,
  Plus,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { countStage2CompletedSections, formatDateTime } from '../../campaignHelpers';
import { ScenePlanEditor } from './ScenePlanEditor';
import { ResearchFactCheckList } from './ResearchFactCheckList';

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

interface CollapsiblePlanSectionProps {
  sectionNumber: string;
  title: string;
  subtitle: string;
  isOpen: boolean;
  isComplete: boolean;
  onToggleOpen: () => void;
  onToggleComplete: () => void;
  children: React.ReactNode;
}

function CollapsiblePlanSection({
  sectionNumber,
  title,
  subtitle,
  isOpen,
  isComplete,
  onToggleOpen,
  onToggleComplete,
  children,
}: CollapsiblePlanSectionProps) {
  return (
    <div
      className={cn(
        'rounded-card border bg-surface overflow-hidden',
        isComplete ? 'border-success/35' : 'border-ch-border',
      )}
    >
      <div className="px-4 py-3 bg-surface-muted/40 border-b border-ch-border flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          className="flex items-center gap-2.5 text-left min-w-0 flex-1"
        >
          {isOpen ? (
            <ChevronDown size={16} className="text-ch-text-muted shrink-0" />
          ) : (
            <ChevronRight size={16} className="text-ch-text-muted shrink-0" />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs sm:text-sm font-bold text-ch-text-primary">
                {sectionNumber} — {title}
              </span>
              {isComplete && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-success/10 text-success border border-success/20">
                  Done
                </span>
              )}
            </div>
            <p className="text-xs text-ch-text-secondary truncate">{subtitle}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={onToggleComplete}
          className={cn(
            'inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border shrink-0 min-h-[32px]',
            isComplete
              ? 'bg-success/10 text-success border-success/30'
              : 'bg-surface text-ch-text-secondary border-ch-border hover:bg-surface-muted',
          )}
          aria-label={`Mark ${title} as ${isComplete ? 'incomplete' : 'complete'}`}
        >
          {isComplete ? <CheckCircle2 size={13} /> : <Circle size={13} />}
          <span className="hidden sm:inline">{isComplete ? 'Completed' : 'Mark Done'}</span>
        </button>
      </div>

      {isOpen && <div className="p-4 space-y-4">{children}</div>}
    </div>
  );
}

const DEFAULT_OPEN_SECTIONS: Record<number, boolean> = {
  1: false,
  2: false,
  3: false,
  4: true, // Full Script default expanded
  5: true, // Scene-by-Scene Visual Plan default expanded
  6: false,
  7: false,
  8: false,
  9: false,
  10: false,
};

function buildInitialData(campaign: CampaignItem): Stage2ScriptingData {
  const existing = campaign.scriptingData || {};
  const latestScript = campaign.scripts?.[campaign.scripts.length - 1];
  return {
    creativeConcept: existing.creativeConcept || {
      coreIdea: campaign.conceptSummary || '',
      referenceNotes: campaign.conceptNotes || '',
    },
    audienceProfile: existing.audienceProfile || {
      primaryAudience: campaign.targetAudience || '',
    },
    mainMessage: existing.mainMessage || {
      coreTakeaway: campaign.objective || '',
    },
    fullScript: existing.fullScript || {
      scriptText: latestScript?.content || '',
      hook: latestScript?.hook || '',
    },
    scenes: existing.scenes || [],
    scenesCompleted: existing.scenesCompleted,
    editingSound: existing.editingSound || {
      aspectRatio: campaign.aspectRatio || '16:9',
    },
    captionText: existing.captionText ?? latestScript?.caption ?? '',
    captionCompleted: existing.captionCompleted,
    ctaPlan: existing.ctaPlan || {
      ctaText: latestScript?.cta || '',
    },
    hashtagsText:
      existing.hashtagsText ??
      (latestScript?.hashtags ? latestScript.hashtags.join(' ') : ''),
    hashtagsCompleted: existing.hashtagsCompleted,
    researchNotes: existing.researchNotes || [],
    researchCompleted: existing.researchCompleted,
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
  const [data, setData] = useState<Stage2ScriptingData>(() => buildInitialData(campaign));
  const [openSections, setOpenSections] = useState<Record<number, boolean>>(DEFAULT_OPEN_SECTIONS);
  const [revisionNote, setRevisionNote] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    setFinalTopic(campaign.finalTopic || '');
    setData(buildInitialData(campaign));
    setIsDirty(false);
    onDirtyChange(false);
  }, [campaign.id, campaign.updatedAt]);

  const updateData = (updater: (prev: Stage2ScriptingData) => Stage2ScriptingData) => {
    setData((prev) => updater(prev));
    if (!isDirty) {
      setIsDirty(true);
      onDirtyChange(true);
    }
  };

  const toggleOpen = (num: number) => {
    setOpenSections((prev) => ({ ...prev, [num]: !prev[num] }));
  };

  const setAllOpen = (open: boolean) => {
    const next: Record<number, boolean> = {};
    for (let i = 1; i <= 10; i++) next[i] = open;
    setOpenSections(next);
  };

  const { completedCount, total, flags } = countStage2CompletedSections(data, campaign.scripts);

  const handleSaveAll = async () => {
    await onSaveCampaign({
      finalTopic: finalTopic.trim() || undefined,
      aspectRatio: data.editingSound?.aspectRatio || campaign.aspectRatio,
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

    await handleSaveAll();
    const hashtags = (data.hashtagsText || '')
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    await onAddScriptVersion({
      content: scriptText,
      hook: data.fullScript?.hook?.trim() || undefined,
      shotBreakdown:
        data.scenes && data.scenes.length > 0
          ? data.scenes.map((s) => `${s.sceneNumber}. ${s.title}`).join(' | ')
          : undefined,
      cta: data.ctaPlan?.ctaText?.trim() || undefined,
      caption: data.captionText?.trim() || undefined,
      hashtags,
      revisionNote: revisionNote.trim() || 'Updated full script revision',
      authorId: currentActorId,
      authorName: currentActorName,
    });
    setRevisionNote('');
  };

  const handleCopyText = async (label: string, text?: string) => {
    if (!text?.trim()) {
      addToast({ type: 'info', message: `${label} is empty.` });
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      addToast({ type: 'success', message: `${label} copied to clipboard.` });
    } catch {
      addToast({ type: 'warning', message: `Copy failed — select and copy ${label} manually.` });
    }
  };

  const latestScript = campaign.scripts?.[campaign.scripts.length - 1];
  const isScriptApproved =
    Boolean(campaign.scriptApproved) ||
    Boolean(campaign.scripts?.some((s) => s.status === 'APPROVED'));

  return (
    <div className="space-y-4">
      {/* Stage 2 Top Summary & Actions Card */}
      <Card>
        <CardHeader className="flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText size={16} className="text-accent shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-ch-text-primary">
                  Stage 2 — Scripting & Planning Workspace
                </h2>
                <span className="px-2 py-0.5 text-xs font-semibold rounded bg-accent/10 text-accent border border-accent/20">
                  {completedCount} of {total} sections completed
                </span>
                <StatusBadge
                  type={isScriptApproved ? 'success' : 'warning'}
                  label={isScriptApproved ? 'Script Approved' : 'Approval Pending'}
                />
              </div>
              <p className="text-xs text-ch-text-secondary">
                10 structured sections covering creative concept, full script, visual scenes, caption, CTA, hashtags, and fact-checks.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <Button type="button" size="sm" variant="outline" onClick={() => setAllOpen(true)}>
              Expand All
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setAllOpen(false)}>
              Collapse All
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              loading={isSaving}
              onClick={handleSaveAll}
            >
              <Save size={14} />
              <span>Save Scripting Plan</span>
            </Button>
          </div>
        </CardHeader>

        <CardBody className="py-3">
          <Input
            label="Final Confirmed Topic / Working Headline"
            value={finalTopic}
            onChange={(e) => {
              setFinalTopic(e.target.value);
              if (!isDirty) {
                setIsDirty(true);
                onDirtyChange(true);
              }
            }}
            placeholder="Confirm the locked campaign topic before writing the full script"
          />
        </CardBody>
      </Card>

      {/* 01 — Creative Concept */}
      <CollapsiblePlanSection
        sectionNumber="01"
        title="Creative Concept"
        subtitle="Core idea, narrative angle, storytelling approach, and execution style"
        isOpen={Boolean(openSections[1])}
        isComplete={flags[1]}
        onToggleOpen={() => toggleOpen(1)}
        onToggleComplete={() =>
          updateData((prev) => ({
            ...prev,
            creativeConcept: {
              ...prev.creativeConcept,
              completed: !flags[1],
            },
          }))
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Textarea
            label="Core Creative Idea"
            rows={2}
            value={data.creativeConcept?.coreIdea || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                creativeConcept: { ...p.creativeConcept, coreIdea: e.target.value },
              }))
            }
            placeholder="Central creative premise of the piece"
          />
          <Textarea
            label="Narrative Angle"
            rows={2}
            value={data.creativeConcept?.narrativeAngle || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                creativeConcept: { ...p.creativeConcept, narrativeAngle: e.target.value },
              }))
            }
            placeholder="Perspective or tension that keeps viewers engaged"
          />
          <Textarea
            label="Storytelling Approach"
            rows={2}
            value={data.creativeConcept?.storytellingApproach || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                creativeConcept: { ...p.creativeConcept, storytellingApproach: e.target.value },
              }))
            }
            placeholder="e.g., Problem -> Solution walkthrough, Founder POV, Case study breakdown"
          />
          <Textarea
            label="Execution Style & Visual Mood"
            rows={2}
            value={data.creativeConcept?.executionStyle || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                creativeConcept: { ...p.creativeConcept, executionStyle: e.target.value },
              }))
            }
            placeholder="Tone, energy, documentary vs talking head + UI demos"
          />
        </div>
        <Input
          label="Inspiration & Concept References"
          value={data.creativeConcept?.referenceNotes || ''}
          onChange={(e) =>
            updateData((p) => ({
              ...p,
              creativeConcept: { ...p.creativeConcept, referenceNotes: e.target.value },
            }))
          }
          placeholder="Notes on style references or benchmark links"
        />
      </CollapsiblePlanSection>

      {/* 02 — Target Audience */}
      <CollapsiblePlanSection
        sectionNumber="02"
        title="Target Audience"
        subtitle="Primary & secondary audience segments, characteristics, and viewing context"
        isOpen={Boolean(openSections[2])}
        isComplete={flags[2]}
        onToggleOpen={() => toggleOpen(2)}
        onToggleComplete={() =>
          updateData((prev) => ({
            ...prev,
            audienceProfile: {
              ...prev.audienceProfile,
              completed: !flags[2],
            },
          }))
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input
            label="Primary Audience"
            value={data.audienceProfile?.primaryAudience || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                audienceProfile: { ...p.audienceProfile, primaryAudience: e.target.value },
              }))
            }
            placeholder="e.g., CTOs / PropTech Leads / Property Investors"
          />
          <Input
            label="Secondary Audience"
            value={data.audienceProfile?.secondaryAudience || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                audienceProfile: { ...p.audienceProfile, secondaryAudience: e.target.value },
              }))
            }
            placeholder="e.g., Operations Managers or Channel Partners"
          />
          <Textarea
            label="Audience Pain Points & Characteristics"
            rows={2}
            value={data.audienceProfile?.characteristics || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                audienceProfile: { ...p.audienceProfile, characteristics: e.target.value },
              }))
            }
            placeholder="Key challenges, level of familiarity, decision criteria"
          />
          <Textarea
            label="Watching Context & Relevance"
            rows={2}
            value={data.audienceProfile?.relevance || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                audienceProfile: { ...p.audienceProfile, relevance: e.target.value },
              }))
            }
            placeholder="Where/how they watch (mobile commute, office desktop) and why they care now"
          />
        </div>
      </CollapsiblePlanSection>

      {/* 03 — Main Message */}
      <CollapsiblePlanSection
        sectionNumber="03"
        title="Main Message"
        subtitle="Core takeaway, supporting points, and desired viewer action"
        isOpen={Boolean(openSections[3])}
        isComplete={flags[3]}
        onToggleOpen={() => toggleOpen(3)}
        onToggleComplete={() =>
          updateData((prev) => ({
            ...prev,
            mainMessage: {
              ...prev.mainMessage,
              completed: !flags[3],
            },
          }))
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Textarea
            label="Single Core Takeaway"
            rows={2}
            value={data.mainMessage?.coreTakeaway || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                mainMessage: { ...p.mainMessage, coreTakeaway: e.target.value },
              }))
            }
            placeholder="If the viewer remembers one sentence, what should it be?"
          />
          <Textarea
            label="Supporting Talking Points"
            rows={2}
            value={data.mainMessage?.supportingPoints || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                mainMessage: { ...p.mainMessage, supportingPoints: e.target.value },
              }))
            }
            placeholder="3 key proof points or arguments backing the main message"
          />
          <Input
            label="What Viewers Should Remember"
            value={data.mainMessage?.viewerMemory || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                mainMessage: { ...p.mainMessage, viewerMemory: e.target.value },
              }))
            }
            placeholder="Key brand impression or statistic"
          />
          <Input
            label="Desired Viewer Response"
            value={data.mainMessage?.desiredResponse || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                mainMessage: { ...p.mainMessage, desiredResponse: e.target.value },
              }))
            }
            placeholder="Trust, urgency, demo enquiry, or share with team"
          />
        </div>
      </CollapsiblePlanSection>

      {/* 04 — Full Script (Default Expanded) */}
      <CollapsiblePlanSection
        sectionNumber="04"
        title="Full Script"
        subtitle="Complete spoken script with hook, speaker cues, revision saves, and script approval"
        isOpen={Boolean(openSections[4])}
        isComplete={flags[4]}
        onToggleOpen={() => toggleOpen(4)}
        onToggleComplete={() =>
          updateData((prev) => ({
            ...prev,
            fullScript: {
              ...prev.fullScript,
              completed: !flags[4],
            },
          }))
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input
            label="Opening Hook (First 5–10 Seconds)"
            value={data.fullScript?.hook || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                fullScript: { ...p.fullScript, hook: e.target.value },
              }))
            }
            placeholder="Attention-grabbing opening line or question"
          />
          <Input
            label="Closing / Outro Line"
            value={data.fullScript?.outro || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                fullScript: { ...p.fullScript, outro: e.target.value },
              }))
            }
            placeholder="Wrap-up transition into CTA"
          />
        </div>

        <Textarea
          label="Full Script Body (Use [Narrator], [Host], or [VO] labels for speakers)"
          rows={10}
          className="font-mono text-xs sm:text-sm leading-relaxed"
          value={data.fullScript?.scriptText || ''}
          onChange={(e) =>
            updateData((p) => ({
              ...p,
              fullScript: { ...p.fullScript, scriptText: e.target.value },
            }))
          }
          placeholder={`[Host]: Welcome back to Corviin...\n[VO]: Here is how operations teams cut turnaround time by 40%...`}
        />

        <Input
          label="Delivery / Pacing Notes for Speaker"
          value={data.fullScript?.speakerNotes || ''}
          onChange={(e) =>
            updateData((p) => ({
              ...p,
              fullScript: { ...p.fullScript, speakerNotes: e.target.value },
            }))
          }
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
                            updateData((p) => ({
                              ...p,
                              fullScript: {
                                ...p.fullScript,
                                scriptText: scr.content,
                                hook: scr.hook || p.fullScript?.hook,
                              },
                            }))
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
                                feedback: reviewFeedback.trim() || 'Script approved for recording',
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
                                feedback: reviewFeedback.trim() || 'Changes requested on draft',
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
      </CollapsiblePlanSection>

      {/* 05 — Scene-by-Scene Visual Plan (Default Expanded) */}
      <CollapsiblePlanSection
        sectionNumber="05"
        title="Scene-by-Scene Visual Plan"
        subtitle="Structured scene cards with narration, visual direction, B-roll, framing, and ready flags"
        isOpen={Boolean(openSections[5])}
        isComplete={flags[5]}
        onToggleOpen={() => toggleOpen(5)}
        onToggleComplete={() =>
          updateData((prev) => ({
            ...prev,
            scenesCompleted: !flags[5],
          }))
        }
      >
        <ScenePlanEditor
          scenes={data.scenes || []}
          onChange={(nextScenes) =>
            updateData((p) => ({
              ...p,
              scenes: nextScenes,
            }))
          }
        />
      </CollapsiblePlanSection>

      {/* 06 — Editing & Sound */}
      <CollapsiblePlanSection
        sectionNumber="06"
        title="Editing & Sound"
        subtitle="Pacing, transitions, music mood, SFX, voiceover, subtitles, color tone, and aspect ratio"
        isOpen={Boolean(openSections[6])}
        isComplete={flags[6]}
        onToggleOpen={() => toggleOpen(6)}
        onToggleComplete={() =>
          updateData((prev) => ({
            ...prev,
            editingSound: {
              ...prev.editingSound,
              completed: !flags[6],
            },
          }))
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Input
            label="Editing Style"
            value={data.editingSound?.editingStyle || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                editingSound: { ...p.editingSound, editingStyle: e.target.value },
              }))
            }
            placeholder="e.g., Fast-paced jump cuts + motion graphics"
          />
          <Input
            label="Pacing & Rhythm"
            value={data.editingSound?.pacingRhythm || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                editingSound: { ...p.editingSound, pacingRhythm: e.target.value },
              }))
            }
            placeholder="e.g., Snappy every 3–4 seconds"
          />
          <Select
            label="Aspect Ratio & Format"
            value={data.editingSound?.aspectRatio || '16:9'}
            options={[
              { value: '16:9', label: '16:9 Landscape (YouTube / Web)' },
              { value: '9:16', label: '9:16 Vertical (Reels / Shorts)' },
              { value: '1:1', label: '1:1 Square (Feed)' },
              { value: '4:5', label: '4:5 Portrait (LinkedIn / IG)' },
            ]}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                editingSound: { ...p.editingSound, aspectRatio: e.target.value },
              }))
            }
          />
          <Input
            label="Transitions & Motion Style"
            value={data.editingSound?.transitions || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                editingSound: { ...p.editingSound, transitions: e.target.value },
              }))
            }
            placeholder="Clean cuts, subtle zoom-ins, slide cards"
          />
          <Input
            label="Background Music Mood"
            value={data.editingSound?.musicMood || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                editingSound: { ...p.editingSound, musicMood: e.target.value },
              }))
            }
            placeholder="e.g., Ambient modern electronic / low-key corporate"
          />
          <Input
            label="Sound Effects (SFX)"
            value={data.editingSound?.soundEffects || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                editingSound: { ...p.editingSound, soundEffects: e.target.value },
              }))
            }
            placeholder="Subtle UI clicks, whooshes on transitions"
          />
          <Input
            label="Voiceover Style"
            value={data.editingSound?.voiceoverStyle || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                editingSound: { ...p.editingSound, voiceoverStyle: e.target.value },
              }))
            }
            placeholder="Conversational, crisp studio tone"
          />
          <Input
            label="Subtitle / Caption Style"
            value={data.editingSound?.subtitleStyle || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                editingSound: { ...p.editingSound, subtitleStyle: e.target.value },
              }))
            }
            placeholder="High-contrast clean Inter bold bottom captions"
          />
          <Input
            label="Color Tone & Output Format"
            value={data.editingSound?.colorTone || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                editingSound: { ...p.editingSound, colorTone: e.target.value },
              }))
            }
            placeholder="Neutral crisp grade • 4K MP4 H.264"
          />
        </div>
        <Textarea
          label="Additional Post-Production Notes"
          rows={2}
          value={data.editingSound?.notes || ''}
          onChange={(e) =>
            updateData((p) => ({
              ...p,
              editingSound: { ...p.editingSound, notes: e.target.value },
            }))
          }
          placeholder="Audio loudness targets, brand outro slate, thumbnail frame request"
        />
      </CollapsiblePlanSection>

      {/* 07 — Caption */}
      <CollapsiblePlanSection
        sectionNumber="07"
        title="Caption"
        subtitle="Ready-to-publish post caption with one-click copy"
        isOpen={Boolean(openSections[7])}
        isComplete={flags[7]}
        onToggleOpen={() => toggleOpen(7)}
        onToggleComplete={() =>
          updateData((prev) => ({
            ...prev,
            captionCompleted: !flags[7],
          }))
        }
      >
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => handleCopyText('Caption', data.captionText)}
          >
            <Copy size={13} />
            <span>Copy Caption</span>
          </Button>
        </div>
        <Textarea
          label="Post Caption Copy"
          rows={5}
          value={data.captionText || ''}
          onChange={(e) =>
            updateData((p) => ({
              ...p,
              captionText: e.target.value,
            }))
          }
          placeholder="Write the full social post description or YouTube video description"
        />
      </CollapsiblePlanSection>

      {/* 08 — CTA */}
      <CollapsiblePlanSection
        sectionNumber="08"
        title="CTA"
        subtitle="Call-to-action wording, action type, and destination URL"
        isOpen={Boolean(openSections[8])}
        isComplete={flags[8]}
        onToggleOpen={() => toggleOpen(8)}
        onToggleComplete={() =>
          updateData((prev) => ({
            ...prev,
            ctaPlan: {
              ...prev.ctaPlan,
              completed: !flags[8],
            },
          }))
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Input
            label="CTA Text"
            value={data.ctaPlan?.ctaText || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                ctaPlan: { ...p.ctaPlan, ctaText: e.target.value },
              }))
            }
            placeholder="e.g., Book a 15-min walkthrough via the link below"
          />
          <Select
            label="CTA Type"
            value={data.ctaPlan?.ctaType || 'Link Click'}
            options={[
              { value: 'Link Click', label: 'Link Click' },
              { value: 'DM', label: 'Direct Message (DM)' },
              { value: 'Comment', label: 'Comment Keyword' },
              { value: 'Lead Form', label: 'Lead / Enquiry Form' },
              { value: 'Call', label: 'Phone / Discovery Call' },
              { value: 'Subscribe', label: 'Subscribe / Follow' },
            ]}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                ctaPlan: { ...p.ctaPlan, ctaType: e.target.value },
              }))
            }
          />
          <Input
            label="Destination Link / Handle"
            value={data.ctaPlan?.destinationLink || ''}
            onChange={(e) =>
              updateData((p) => ({
                ...p,
                ctaPlan: { ...p.ctaPlan, destinationLink: e.target.value },
              }))
            }
            placeholder="https://corviin.com/demo"
          />
        </div>
      </CollapsiblePlanSection>

      {/* 09 — Hashtags */}
      <CollapsiblePlanSection
        sectionNumber="09"
        title="Hashtags"
        subtitle="Hashtag set ready for copy and posting"
        isOpen={Boolean(openSections[9])}
        isComplete={flags[9]}
        onToggleOpen={() => toggleOpen(9)}
        onToggleComplete={() =>
          updateData((prev) => ({
            ...prev,
            hashtagsCompleted: !flags[9],
          }))
        }
      >
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => handleCopyText('Hashtags', data.hashtagsText)}
          >
            <Copy size={13} />
            <span>Copy All Hashtags</span>
          </Button>
        </div>
        <Input
          label="Hashtags (space or comma separated)"
          value={data.hashtagsText || ''}
          onChange={(e) =>
            updateData((p) => ({
              ...p,
              hashtagsText: e.target.value,
            }))
          }
          placeholder="#CorviinHub #Operations #EnterpriseTech #WorkflowAutomation"
        />
        {data.hashtagsText?.trim() && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {data.hashtagsText
              .split(/[\s,]+/)
              .map((h) => h.trim())
              .filter(Boolean)
              .map((tag, i) => (
                <span
                  key={`${tag}-${i}`}
                  className="px-2 py-0.5 text-xs font-medium rounded bg-surface-muted border border-ch-border text-accent"
                >
                  {tag.startsWith('#') ? tag : `#${tag}`}
                </span>
              ))}
          </div>
        )}
      </CollapsiblePlanSection>

      {/* 10 — Research & Fact-Check Notes */}
      <CollapsiblePlanSection
        sectionNumber="10"
        title="Research & Fact-Check Notes"
        subtitle="Verify claims, data sources, and compliance accuracy before production"
        isOpen={Boolean(openSections[10])}
        isComplete={flags[10]}
        onToggleOpen={() => toggleOpen(10)}
        onToggleComplete={() =>
          updateData((prev) => ({
            ...prev,
            researchCompleted: !flags[10],
          }))
        }
      >
        <ResearchFactCheckList
          items={data.researchNotes || []}
          onChange={(nextItems) =>
            updateData((p) => ({
              ...p,
              researchNotes: nextItems,
            }))
          }
          currentActorName={currentActorName}
        />
      </CollapsiblePlanSection>
    </div>
  );
}

