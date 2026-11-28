import {
  CampaignAssetCategory,
  CampaignItem,
  CampaignStage,
  ContentPlatform,
  ContentStatus,
  ScriptVersion,
  Stage2ScriptingData,
  TaskItem,
  TaskPriority,
} from '@corviin-hub/shared';

export interface StageMeta {
  stage: CampaignStage;
  stepNumber: number;
  label: string;
  shortLabel: string;
  description: string;
  nextStage: CampaignStage | null;
  nextCtaLabel: string | null;
}

export const STAGE_SEQUENCE: CampaignStage[] = [
  CampaignStage.INITIAL_IDEA,
  CampaignStage.SCRIPTING_PLANNING,
  CampaignStage.RECORDING_UPLOAD,
  CampaignStage.EDITING_FINAL,
  CampaignStage.POSTING_COMPLETION,
];

export const STAGE_META_MAP: Record<CampaignStage, StageMeta> = {
  [CampaignStage.INITIAL_IDEA]: {
    stage: CampaignStage.INITIAL_IDEA,
    stepNumber: 1,
    label: 'Initial Idea',
    shortLabel: 'Idea',
    description: 'Define campaign concept, objective, audience, and reference links.',
    nextStage: CampaignStage.SCRIPTING_PLANNING,
    nextCtaLabel: 'Continue to Stage 2 — Scripting & Planning',
  },
  [CampaignStage.SCRIPTING_PLANNING]: {
    stage: CampaignStage.SCRIPTING_PLANNING,
    stepNumber: 2,
    label: 'Scripting & Planning',
    shortLabel: 'Scripting',
    description: 'Complete the 10-section production plan, script, scenes, and fact-checks.',
    nextStage: CampaignStage.RECORDING_UPLOAD,
    nextCtaLabel: 'Continue to Stage 3 — Recording & Asset Upload',
  },
  [CampaignStage.RECORDING_UPLOAD]: {
    stage: CampaignStage.RECORDING_UPLOAD,
    stepNumber: 3,
    label: 'Recording & Asset Upload',
    shortLabel: 'Recording',
    description: 'Track shoot logistics, shot checklist, and upload raw production files.',
    nextStage: CampaignStage.EDITING_FINAL,
    nextCtaLabel: 'Continue to Stage 4 — Editing & Final Asset',
  },
  [CampaignStage.EDITING_FINAL]: {
    stage: CampaignStage.EDITING_FINAL,
    stepNumber: 4,
    label: 'Editing & Final Asset',
    shortLabel: 'Editing',
    description: 'Manage editing brief, revision rounds, and approve the final deliverable.',
    nextStage: CampaignStage.POSTING_COMPLETION,
    nextCtaLabel: 'Continue to Stage 5 — Posting & Completion',
  },
  [CampaignStage.POSTING_COMPLETION]: {
    stage: CampaignStage.POSTING_COMPLETION,
    stepNumber: 5,
    label: 'Posting & Completion',
    shortLabel: 'Posting',
    description: 'Publish content, confirm checklist, and record optional performance metrics.',
    nextStage: null,
    nextCtaLabel: null,
  },
};

export function getStageIndex(stage: CampaignStage): number {
  const idx = STAGE_SEQUENCE.indexOf(stage);
  return idx === -1 ? 0 : idx;
}

export function getReadableStatus(campaign: CampaignItem): {
  label: string;
  badgeType: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
} {
  if (campaign.status === ContentStatus.CANCELLED) {
    return { label: 'Archived', badgeType: 'neutral' };
  }
  if (campaign.status === ContentStatus.PUBLISHED || campaign.completionDate) {
    return { label: 'Completed', badgeType: 'success' };
  }
  if (campaign.status === ContentStatus.DELAYED) {
    return { label: 'Delayed', badgeType: 'danger' };
  }
  if (campaign.status === ContentStatus.READY_FOR_REVIEW) {
    return { label: 'Review', badgeType: 'warning' };
  }
  if (campaign.status === ContentStatus.APPROVED) {
    return { label: 'Approved', badgeType: 'info' };
  }
  if (campaign.status === ContentStatus.IN_PROGRESS) {
    return { label: 'In Progress', badgeType: 'info' };
  }
  return { label: 'Draft', badgeType: 'neutral' };
}

export function getReadablePlatform(platform: ContentPlatform | string): string {
  switch (platform) {
    case ContentPlatform.YOUTUBE:
      return 'YouTube';
    case ContentPlatform.LINKEDIN:
      return 'LinkedIn';
    case ContentPlatform.INSTAGRAM:
      return 'Instagram';
    case ContentPlatform.TWITTER_X:
      return 'X (Twitter)';
    case ContentPlatform.WEBSITE_BLOG:
      return 'Website Blog';
    case ContentPlatform.NEWSLETTER:
      return 'Newsletter';
    default:
      return String(platform);
  }
}

export function getReadablePriority(priority?: TaskPriority): string {
  switch (priority) {
    case TaskPriority.URGENT:
      return 'Urgent';
    case TaskPriority.HIGH:
      return 'High';
    case TaskPriority.MEDIUM:
      return 'Medium';
    case TaskPriority.LOW:
      return 'Low';
    default:
      return 'Medium';
  }
}

export function formatShortDate(iso?: string): string {
  if (!iso) return 'Not set';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(iso?: string): string {
  if (!iso) return 'Just now';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getStageAdvanceCheck(campaign: CampaignItem, targetStage: CampaignStage): {
  isReady: boolean;
  requirementLabel: string;
  blockerReason: string;
} {
  if (targetStage === CampaignStage.SCRIPTING_PLANNING) {
    const ok = Boolean(campaign.title?.trim() && campaign.description?.trim());
    return {
      isReady: ok,
      requirementLabel: 'Campaign title and short description are filled.',
      blockerReason: 'Please provide both a campaign title and short description before moving to Scripting & Planning.',
    };
  }

  if (targetStage === CampaignStage.RECORDING_UPLOAD) {
    const ok = Boolean(
      campaign.scriptApproved ||
        campaign.scripts?.some((s) => s.status === 'APPROVED'),
    );
    return {
      isReady: ok,
      requirementLabel: 'Script revision is approved.',
      blockerReason: 'Approve a script revision in Stage 2 (Full Script) before moving to Recording & Asset Upload.',
    };
  }

  if (targetStage === CampaignStage.EDITING_FINAL) {
    const ok = Boolean(
      campaign.assetLinks?.some(
        (a) =>
          a.category === 'RAW_FOOTAGE' ||
          a.category === 'AUDIO_VO' ||
          a.category === 'IMAGES',
      ) || campaign.footageChecklist?.some((f) => f.status === 'DONE'),
    );
    return {
      isReady: ok,
      requirementLabel: 'At least one shot is marked Done or a raw production file is uploaded.',
      blockerReason: 'Mark at least one footage shot as Done or upload raw footage/audio before moving to Editing & Final Asset.',
    };
  }

  if (targetStage === CampaignStage.POSTING_COMPLETION) {
    const ok = Boolean(
      campaign.finalAssetApproved ||
        campaign.assetLinks?.some(
          (a) => a.isFinalApproved || a.category === 'FINAL_APPROVED',
        ),
    );
    return {
      isReady: ok,
      requirementLabel: 'Final edited asset is approved.',
      blockerReason: 'Approve the final edited asset in Stage 4 before moving to Posting & Completion.',
    };
  }

  return {
    isReady: true,
    requirementLabel: 'All stage prerequisites satisfied.',
    blockerReason: '',
  };
}

export function countStage2CompletedSections(
  data?: Stage2ScriptingData,
  scripts?: ScriptVersion[],
): { completedCount: number; total: number; flags: Record<number, boolean> } {
  const d = data || {};
  const cc = d.creativeConcept;
  const s1 = Boolean(
    cc?.completed ||
      cc?.coreIdea?.trim() ||
      cc?.narrativeAngle?.trim() ||
      cc?.storytellingApproach?.trim() ||
      cc?.executionStyle?.trim(),
  );

  const aud = d.audienceProfile;
  const s2 = Boolean(
    aud?.completed ||
      aud?.primaryAudience?.trim() ||
      aud?.characteristics?.trim() ||
      aud?.relevance?.trim(),
  );

  const mm = d.mainMessage;
  const s3 = Boolean(
    mm?.completed ||
      mm?.coreTakeaway?.trim() ||
      mm?.supportingPoints?.trim() ||
      mm?.desiredResponse?.trim(),
  );

  const fs = d.fullScript;
  const s4 = Boolean(
    fs?.completed ||
      fs?.scriptText?.trim() ||
      (scripts && scripts.some((s) => s.content?.trim())),
  );

  const s5 = Boolean(
    d.scenesCompleted ||
      (d.scenes && d.scenes.length > 0 && d.scenes.some((sc) => sc.title.trim())),
  );

  const es = d.editingSound;
  const s6 = Boolean(
    es?.completed ||
      es?.editingStyle?.trim() ||
      es?.pacingRhythm?.trim() ||
      es?.musicMood?.trim() ||
      es?.aspectRatio?.trim(),
  );

  const s7 = Boolean(
    d.captionCompleted ||
      d.captionText?.trim() ||
      scripts?.some((s) => s.caption?.trim()),
  );

  const s8 = Boolean(
    d.ctaPlan?.completed ||
      d.ctaPlan?.ctaText?.trim() ||
      scripts?.some((s) => s.cta?.trim()),
  );

  const s9 = Boolean(
    d.hashtagsCompleted ||
      d.hashtagsText?.trim() ||
      scripts?.some((s) => s.hashtags && s.hashtags.length > 0),
  );

  const s10 = Boolean(
    d.researchCompleted ||
      (d.researchNotes && d.researchNotes.length > 0),
  );

  const flags: Record<number, boolean> = {
    1: s1,
    2: s2,
    3: s3,
    4: s4,
    5: s5,
    6: s6,
    7: s7,
    8: s8,
    9: s9,
    10: s10,
  };

  const completedCount = Object.values(flags).filter(Boolean).length;
  return { completedCount, total: 10, flags };
}

export const STAGE_ASSET_CATEGORIES: Record<CampaignStage, CampaignAssetCategory[]> = {
  [CampaignStage.INITIAL_IDEA]: ['REFERENCES', 'OTHER'],
  [CampaignStage.SCRIPTING_PLANNING]: ['SCRIPTS', 'REFERENCES', 'OTHER'],
  [CampaignStage.RECORDING_UPLOAD]: ['RAW_FOOTAGE', 'IMAGES', 'AUDIO_VO', 'OTHER'],
  [CampaignStage.EDITING_FINAL]: ['DRAFT_EDITS', 'FINAL_APPROVED', 'AUDIO_VO', 'IMAGES'],
  [CampaignStage.POSTING_COMPLETION]: ['FINAL_APPROVED', 'PUBLISHED_PROOF', 'IMAGES'],
};

export const ASSET_CATEGORY_LABELS: Record<CampaignAssetCategory, string> = {
  REFERENCES: 'Reference / Moodboard',
  SCRIPTS: 'Script Document',
  RAW_FOOTAGE: 'Raw Footage',
  IMAGES: 'Images / Graphics',
  AUDIO_VO: 'Audio / Voiceover',
  DRAFT_EDITS: 'Draft Edit',
  FINAL_APPROVED: 'Final Approved Asset',
  PUBLISHED_PROOF: 'Published Proof / Post',
  OTHER: 'Other File',
};

export function extractTaskStage(task: TaskItem): CampaignStage | null {
  const match = task.description?.match(/\[stage:([A-Z_]+)\]/);
  if (!match) return null;
  const val = match[1] as CampaignStage;
  return STAGE_SEQUENCE.includes(val) ? val : null;
}

export function cleanTaskDescription(description?: string): string | undefined {
  if (!description) return undefined;
  return description.replace(/Campaign Stage:[^\[]*\[stage:[A-Z_]+\]/g, '').trim() || undefined;
}

