import React from 'react';
import {
  CampaignItem,
  CampaignStage,
  CreateScriptVersionDto,
  FootageChecklistItem,
  Profile,
  UpdateCampaignDto,
  UpdateScriptStatusDto,
} from '@corviin-hub/shared';
import { Button } from '@/components/ui/Button';
import { Eye, ArrowRight } from 'lucide-react';
import { STAGE_META_MAP, getStageIndex } from '../campaignHelpers';
import { Stage1IdeaSection } from './stages/Stage1IdeaSection';
import { Stage2ScriptingWorkspace } from './stages/Stage2ScriptingWorkspace';
import { Stage3RecordingWorkspace } from './stages/Stage3RecordingWorkspace';
import { Stage4EditingWorkspace } from './stages/Stage4EditingWorkspace';
import { Stage5PostingWorkspace } from './stages/Stage5PostingWorkspace';

interface StageWorkspaceProps {
  campaign: CampaignItem;
  viewedStage: CampaignStage;
  profiles: Profile[];
  currentActorId: string;
  currentActorName: string;
  onJumpToCurrentStage: () => void;
  onSaveCampaign: (dto: UpdateCampaignDto) => Promise<void>;
  onAddScriptVersion: (dto: CreateScriptVersionDto) => Promise<void>;
  onUpdateScriptStatus: (scriptId: string, dto: UpdateScriptStatusDto) => Promise<void>;
  onUpdateFootageChecklist: (items: FootageChecklistItem[]) => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  isSaving: boolean;
}

export function StageWorkspace({
  campaign,
  viewedStage,
  profiles,
  currentActorId,
  currentActorName,
  onJumpToCurrentStage,
  onSaveCampaign,
  onAddScriptVersion,
  onUpdateScriptStatus,
  onUpdateFootageChecklist,
  onDirtyChange,
  isSaving,
}: StageWorkspaceProps) {
  const viewedMeta = STAGE_META_MAP[viewedStage];
  const currentMeta = STAGE_META_MAP[campaign.stage];
  const isDifferentStage = viewedStage !== campaign.stage;
  const isPastStage = getStageIndex(viewedStage) < getStageIndex(campaign.stage);

  return (
    <section aria-label={`Stage ${viewedMeta.stepNumber}: ${viewedMeta.label}`} className="space-y-4">
      {/* Contextual Read/Inspect Banner when viewing another stage */}
      {isDifferentStage && (
        <div className="px-4 py-3 rounded-card border border-accent/30 bg-surface-selected/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start sm:items-center gap-2 text-xs text-ch-text-primary">
            <Eye size={15} className="text-accent shrink-0 mt-0.5 sm:mt-0" />
            <span>
              Viewing <strong>Stage {viewedMeta.stepNumber}: {viewedMeta.label}</strong>{' '}
              ({isPastStage ? 'completed stage' : 'upcoming stage preview'}). Campaign is currently at{' '}
              <strong>Stage {currentMeta.stepNumber}: {currentMeta.label}</strong>.
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={onJumpToCurrentStage}
            className="shrink-0 self-start sm:self-auto"
          >
            <span>Return to Current Stage</span>
            <ArrowRight size={13} />
          </Button>
        </div>
      )}

      {viewedStage === CampaignStage.INITIAL_IDEA && (
        <Stage1IdeaSection
          campaign={campaign}
          profiles={profiles}
          onSave={onSaveCampaign}
          onDirtyChange={onDirtyChange}
          isSaving={isSaving}
        />
      )}

      {viewedStage === CampaignStage.SCRIPTING_PLANNING && (
        <Stage2ScriptingWorkspace
          campaign={campaign}
          currentActorId={currentActorId}
          currentActorName={currentActorName}
          onSaveCampaign={onSaveCampaign}
          onAddScriptVersion={onAddScriptVersion}
          onUpdateScriptStatus={onUpdateScriptStatus}
          onDirtyChange={onDirtyChange}
          isSaving={isSaving}
        />
      )}

      {viewedStage === CampaignStage.RECORDING_UPLOAD && (
        <Stage3RecordingWorkspace
          campaign={campaign}
          onSaveCampaign={onSaveCampaign}
          onSaveChecklist={onUpdateFootageChecklist}
          onDirtyChange={onDirtyChange}
          isSaving={isSaving}
        />
      )}

      {viewedStage === CampaignStage.EDITING_FINAL && (
        <Stage4EditingWorkspace
          campaign={campaign}
          profiles={profiles}
          currentActorName={currentActorName}
          onSaveCampaign={onSaveCampaign}
          onDirtyChange={onDirtyChange}
          isSaving={isSaving}
        />
      )}

      {viewedStage === CampaignStage.POSTING_COMPLETION && (
        <Stage5PostingWorkspace
          campaign={campaign}
          profiles={profiles}
          onSaveCampaign={onSaveCampaign}
          onDirtyChange={onDirtyChange}
          isSaving={isSaving}
        />
      )}
    </section>
  );
}
