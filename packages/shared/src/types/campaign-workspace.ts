import { CampaignStage } from '../enums/index';

export type CampaignSaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

export type ResearchVerificationStatus =
  | 'NOT_CHECKED'
  | 'NEEDS_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED';

export type EditingRevisionStatus =
  | 'PENDING_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED';

export interface ScenePlanItem {
  id: string;
  sceneNumber: number;
  title: string;
  sceneDescription?: string;
  narrationOrDialogue?: string;
  visualDirection?: string;
  suggestedFootage?: string;
  cameraType?: string;
  onScreenText?: string;
  locationOrSetting?: string;
  attachmentNotes?: string;
  notes?: string;
  isReady: boolean;
}

export interface ResearchFactCheckItem {
  id: string;
  topicOrClaim: string;
  sourceTitle?: string;
  sourceUrl?: string;
  sourceType?: string;
  verificationStatus: ResearchVerificationStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  notes?: string;
}

export interface CreativeConceptSection {
  coreIdea?: string;
  narrativeAngle?: string;
  storytellingApproach?: string;
  executionStyle?: string;
  referenceNotes?: string;
  completed?: boolean;
}

export interface TargetAudienceSection {
  primaryAudience?: string;
  secondaryAudience?: string;
  characteristics?: string;
  watchingContext?: string;
  relevance?: string;
  completed?: boolean;
}

export interface MainMessageSection {
  coreTakeaway?: string;
  supportingPoints?: string;
  viewerMemory?: string;
  desiredResponse?: string;
  completed?: boolean;
}

export interface FullScriptSection {
  scriptText?: string;
  speakerNotes?: string;
  hook?: string;
  outro?: string;
  lastEditedAt?: string;
  lastEditedBy?: string;
  completed?: boolean;
}

export interface EditingSoundSection {
  editingStyle?: string;
  pacingRhythm?: string;
  transitions?: string;
  musicMood?: string;
  soundEffects?: string;
  voiceoverStyle?: string;
  subtitleStyle?: string;
  colorTone?: string;
  outputFormat?: string;
  aspectRatio?: string;
  notes?: string;
  completed?: boolean;
}

export interface CtaPlanSection {
  ctaText?: string;
  ctaType?: string;
  destinationLink?: string;
  completed?: boolean;
}

export interface Stage2ScriptingData {
  creativeConcept?: CreativeConceptSection;
  audienceProfile?: TargetAudienceSection;
  mainMessage?: MainMessageSection;
  fullScript?: FullScriptSection;
  scenes?: ScenePlanItem[];
  scenesCompleted?: boolean;
  editingSound?: EditingSoundSection;
  captionText?: string;
  captionCompleted?: boolean;
  ctaPlan?: CtaPlanSection;
  hashtagsText?: string;
  hashtagsCompleted?: boolean;
  researchNotes?: ResearchFactCheckItem[];
  researchCompleted?: boolean;
}

export interface EditingRevisionItem {
  id: string;
  versionLabel: string;
  fileName: string;
  assetLinkId?: string;
  fileUrl?: string;
  uploadedBy: string;
  uploadedAt: string;
  editorNote?: string;
  reviewerFeedback?: string;
  status: EditingRevisionStatus;
}

export interface PublishChecklistState {
  captionReady?: boolean;
  ctaVerified?: boolean;
  hashtagsReady?: boolean;
  finalAssetConfirmed?: boolean;
  linkAdded?: boolean;
}

export interface CampaignPerformanceMetrics {
  views?: number;
  reach?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
  enquiries?: number;
  notes?: string;
}

export interface CampaignStageMetadataFields {
  /** Stage 1 optional additions */
  workingTitle?: string;
  conceptSummary?: string;
  targetPlatformNotes?: string;
  ideaReviewedBy?: string;
  /** Stage 2 structured 10-section data */
  scriptingData?: Stage2ScriptingData;
  /** Stage 3 optional additions */
  shootDate?: string;
  recordingNotes?: string;
  /** Stage 4 structured revision rounds */
  editingRevisions?: EditingRevisionItem[];
  /** Stage 5 posting checklist, notes & metrics */
  publishingNotes?: string;
  publishedBy?: string;
  publishChecklist?: PublishChecklistState;
  campaignMetrics?: CampaignPerformanceMetrics;
  /** Stage indicator on linked records */
  stageTag?: CampaignStage;
}

