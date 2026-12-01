import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CampaignSaveStatus,
  CampaignStage,
  ContentStatus,
  CreateCampaignTaskDto,
  CreateScriptVersionDto,
  FootageChecklistItem,
  LinkCampaignAssetDto,
  TaskItem,
  TaskStatus,
  UpdateCampaignDto,
  UpdateScriptStatusDto,
} from '@corviin-hub/shared';
import { useAppStore } from '@/lib/store';
import { useProfiles } from '@/hooks/useProfiles';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { queryKeys } from '@/lib/queryKeys';
import {
  fetchCampaignById,
  updateCampaign,
  advanceCampaignStage,
  addScriptVersion,
  updateScriptStatus,
  updateFootageChecklist,
  linkCampaignAsset,
  unlinkCampaignAsset,
  createCampaignTask,
  fetchCampaignTasks,
  archiveCampaign,
  deleteCampaign,
} from '@/services/campaigns';
import { completeTask, updateTask } from '@/services/tasks';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { LoadingState, ErrorState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { CampaignDetailHeader } from './components/CampaignDetailHeader';
import { CampaignStageStepper } from './components/CampaignStageStepper';
import { StageWorkspace } from './components/StageWorkspace';
import { CampaignStageAssetsPanel } from './components/CampaignStageAssetsPanel';
import { CampaignTasksSection } from './components/CampaignTasksSection';
import { CampaignActivitySection } from './components/CampaignActivitySection';
import { AdvanceStageDialog } from './components/AdvanceStageDialog';
import { EditCampaignDialog } from './components/EditCampaignDialog';
import { STAGE_META_MAP } from './campaignHelpers';

export function CampaignDetailPage() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const selectedWorkspaceId = useAppStore((s) => s.selectedWorkspaceId);
  const selectedProfileId = useAppStore((s) => s.selectedProfileId);
  const workspaceId = selectedWorkspaceId || '';
  const profileId = selectedProfileId || '';

  const { data: profiles = [] } = useProfiles();
  const { data: workspaces = [] } = useWorkspaces();

  const currentProfile = profiles.find((p) => p.id === profileId);
  const currentWorkspace = workspaces.find((w) => w.id === workspaceId);

  const [viewedStage, setViewedStage] = useState<CampaignStage | null>(null);
  const [saveStatus, setSaveStatus] = useState<CampaignSaveStatus>('saved');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [pendingStageSwitch, setPendingStageSwitch] = useState<CampaignStage | null>(null);

  const [advanceTargetStage, setAdvanceTargetStage] = useState<CampaignStage | null>(null);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const {
    data: campaign,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: queryKeys.campaigns.detail(workspaceId, campaignId || ''),
    queryFn: () => fetchCampaignById(workspaceId, campaignId!),
    enabled: Boolean(campaignId && workspaceId),
  });

  const {
    data: tasks = [],
    isLoading: isTasksLoading,
    refetch: refetchTasks,
  } = useQuery({
    queryKey: [...queryKeys.campaigns.detail(workspaceId, campaignId || ''), 'tasks'],
    queryFn: () => fetchCampaignTasks(workspaceId, campaignId!),
    enabled: Boolean(campaignId && workspaceId),
  });

  useEffect(() => {
    if (campaign) {
      setViewedStage((prev) => prev || campaign.stage);
    }
  }, [campaign?.id, campaign?.stage]);

  // Warn browser tab close / reload if unsaved edits exist
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const invalidateCampaign = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.all(workspaceId) });
    if (campaignId) {
      queryClient.invalidateQueries({
        queryKey: queryKeys.campaigns.detail(workspaceId, campaignId),
      });
    }
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(workspaceId) });
  };

  const updateMutation = useMutation({
    mutationFn: (dto: UpdateCampaignDto) => {
      setSaveStatus('saving');
      return updateCampaign(workspaceId, campaignId!, dto);
    },
    onSuccess: () => {
      setSaveStatus('saved');
      setHasUnsavedChanges(false);
      invalidateCampaign();
      addToast({ type: 'success', message: 'Campaign changes saved.' });
    },
    onError: () => {
      setSaveStatus('error');
      addToast({ type: 'error', message: 'Could not save changes. Please retry.' });
    },
  });

  const advanceMutation = useMutation({
    mutationFn: ({ toStage, notes }: { toStage: CampaignStage; notes?: string }) =>
      advanceCampaignStage(workspaceId, campaignId!, {
        toStage,
        actorId: profileId,
        actorName: currentProfile?.displayName || 'Acting Profile',
        notes,
      }),
    onSuccess: (updated) => {
      setViewedStage(updated.stage);
      setHasUnsavedChanges(false);
      setSaveStatus('saved');
      invalidateCampaign();
      addToast({
        type: 'success',
        message: `Moved to Stage ${STAGE_META_MAP[updated.stage].stepNumber}: ${STAGE_META_MAP[updated.stage].label}`,
      });
    },
    onError: (err: Error) => {
      addToast({
        type: 'error',
        message: err.message || 'Stage transition requirements are not yet satisfied.',
      });
    },
  });

  const addScriptMutation = useMutation({
    mutationFn: (dto: CreateScriptVersionDto) =>
      addScriptVersion(workspaceId, campaignId!, dto),
    onSuccess: () => {
      invalidateCampaign();
      addToast({ type: 'success', message: 'Script revision saved.' });
    },
  });

  const scriptStatusMutation = useMutation({
    mutationFn: ({ scriptId, dto }: { scriptId: string; dto: UpdateScriptStatusDto }) =>
      updateScriptStatus(workspaceId, campaignId!, scriptId, dto),
    onSuccess: () => {
      invalidateCampaign();
      addToast({ type: 'success', message: 'Script review status updated.' });
    },
  });

  const footageMutation = useMutation({
    mutationFn: (items: FootageChecklistItem[]) =>
      updateFootageChecklist(workspaceId, campaignId!, { items }),
    onSuccess: () => {
      invalidateCampaign();
    },
  });

  const linkAssetMutation = useMutation({
    mutationFn: (dto: LinkCampaignAssetDto) =>
      linkCampaignAsset(workspaceId, campaignId!, dto),
    onSuccess: () => {
      invalidateCampaign();
      queryClient.invalidateQueries({ queryKey: queryKeys.assets.all(workspaceId) });
    },
  });

  const unlinkAssetMutation = useMutation({
    mutationFn: (linkId: string) =>
      unlinkCampaignAsset(workspaceId, campaignId!, linkId),
    onSuccess: () => {
      invalidateCampaign();
      addToast({ type: 'info', message: 'Unlinked from campaign (kept in Assets & Storage).' });
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: (dto: CreateCampaignTaskDto) =>
      createCampaignTask(workspaceId, campaignId!, dto),
    onSuccess: () => {
      refetchTasks();
      invalidateCampaign();
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all(workspaceId) });
      addToast({ type: 'success', message: 'Task created and linked to campaign.' });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveCampaign(workspaceId, campaignId!),
    onSuccess: () => {
      invalidateCampaign();
      addToast({ type: 'info', message: 'Campaign archived.' });
      navigate('/app/campaigns');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteCampaign(workspaceId, campaignId!),
    onSuccess: () => {
      invalidateCampaign();
      addToast({ type: 'info', message: 'Campaign deleted.' });
      navigate('/app/campaigns');
    },
  });

  const handleToggleTaskComplete = async (task: TaskItem) => {
    try {
      if (task.status === TaskStatus.COMPLETED) {
        await updateTask(task.id, { title: task.title });
      } else {
        await completeTask(task.id, { completionNote: 'Completed from campaign workspace' });
      }
      await refetchTasks();
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all(workspaceId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(workspaceId) });
    } catch {
      addToast({ type: 'error', message: 'Could not update task status.' });
    }
  };

  const handleStageSelect = (nextStage: CampaignStage) => {
    if (nextStage === viewedStage) return;
    if (hasUnsavedChanges) {
      setPendingStageSwitch(nextStage);
      return;
    }
    setViewedStage(nextStage);
  };

  const handleDirtyChange = (dirty: boolean) => {
    setHasUnsavedChanges(dirty);
    setSaveStatus(dirty ? 'unsaved' : 'saved');
  };

  if (isLoading) {
    return (
      <LoadingState
        message="Loading campaign workspace..."
        description="Fetching stage plan, script versions, linked tasks, and assets."
      />
    );
  }

  if (error || !campaign) {
    return (
      <ErrorState
        title="Campaign not found"
        message="This campaign could not be loaded or belongs to another workspace."
        onRetry={() => refetch()}
        onBack={() => navigate('/app/campaigns')}
      />
    );
  }

  const activeViewedStage = viewedStage || campaign.stage;
  const ownerName =
    profiles.find((p) => p.id === campaign.ownerId)?.displayName || campaign.ownerId;
  const actorName = currentProfile?.displayName || 'Acting Profile';

  return (
    <div className="space-y-4 sm:space-y-5 pb-12">
      {/* Layer 1: Compact Campaign Header */}
      <CampaignDetailHeader
        campaign={campaign}
        ownerName={ownerName}
        workspaceName={currentWorkspace?.name}
        saveStatus={saveStatus}
        onAdvanceStageClick={(targetStage) => setAdvanceTargetStage(targetStage)}
        onMarkCompletedClick={async () => {
          await updateMutation.mutateAsync({
            status: ContentStatus.PUBLISHED,
            completionDate: new Date().toISOString(),
          });
        }}
        onEditClick={() => setIsEditOpen(true)}
        onArchiveClick={() => setArchiveConfirmOpen(true)}
        onDeleteClick={() => setDeleteConfirmOpen(true)}
        isBusy={
          updateMutation.isPending ||
          advanceMutation.isPending ||
          archiveMutation.isPending ||
          deleteMutation.isPending
        }
      />

      {/* Layer 2: Five-Stage Lifecycle Selector */}
      <CampaignStageStepper
        currentStage={campaign.stage}
        selectedStage={activeViewedStage}
        onStageSelect={handleStageSelect}
      />

      {/* Layer 3: Selected Stage Workspace + Contextual Inline Sections (No Top-Level Page Tabs) */}
      <StageWorkspace
        campaign={campaign}
        viewedStage={activeViewedStage}
        profiles={profiles}
        currentActorId={profileId}
        currentActorName={actorName}
        onJumpToCurrentStage={() => handleStageSelect(campaign.stage)}
        onSaveCampaign={async (dto) => {
          await updateMutation.mutateAsync(dto);
        }}
        onAddScriptVersion={async (dto) => {
          await addScriptMutation.mutateAsync(dto);
        }}
        onUpdateScriptStatus={async (scriptId, dto) => {
          await scriptStatusMutation.mutateAsync({ scriptId, dto });
        }}
        onUpdateFootageChecklist={async (items) => {
          await footageMutation.mutateAsync(items);
        }}
        onDirtyChange={handleDirtyChange}
        isSaving={updateMutation.isPending || addScriptMutation.isPending}
      />

      {/* Contextual Related Tasks & Campaign Files Side-by-Side on Large Screens, Stacked on Mobile */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <CampaignTasksSection
          campaignId={campaign.id}
          viewedStage={activeViewedStage}
          defaultDeadline={campaign.targetPublishDate}
          defaultAssigneeId={campaign.ownerId}
          tasks={tasks}
          profiles={profiles}
          isLoading={isTasksLoading}
          onCreateTask={async (dto) => {
            await createTaskMutation.mutateAsync(dto);
          }}
          onToggleTaskComplete={handleToggleTaskComplete}
        />

        <CampaignStageAssetsPanel
          campaign={campaign}
          viewedStage={activeViewedStage}
          workspaceId={workspaceId}
          currentActorId={profileId}
          currentActorName={actorName}
          onLinkAsset={async (dto) => {
            await linkAssetMutation.mutateAsync(dto);
          }}
          onUnlinkAsset={async (linkId) => {
            await unlinkAssetMutation.mutateAsync(linkId);
          }}
          isBusy={linkAssetMutation.isPending || unlinkAssetMutation.isPending}
        />
      </div>

      {/* Collapsible Stage Audit History & Activity */}
      <CampaignActivitySection
        stageHistory={campaign.stageHistory || []}
        activity={campaign.activity || []}
      />

      {/* Stage Transition Modal */}
      {advanceTargetStage && (
        <AdvanceStageDialog
          open={Boolean(advanceTargetStage)}
          onClose={() => setAdvanceTargetStage(null)}
          campaign={campaign}
          targetStage={advanceTargetStage}
          onConfirm={async (notes) => {
            await advanceMutation.mutateAsync({
              toStage: advanceTargetStage,
              notes,
            });
          }}
          isLoading={advanceMutation.isPending}
        />
      )}

      {/* Unsaved Changes Protection When Switching Stages */}
      <ConfirmDialog
        open={Boolean(pendingStageSwitch)}
        onClose={() => setPendingStageSwitch(null)}
        onConfirm={() => {
          if (pendingStageSwitch) {
            setHasUnsavedChanges(false);
            setSaveStatus('saved');
            setViewedStage(pendingStageSwitch);
            setPendingStageSwitch(null);
          }
        }}
        title="Discard Unsaved Changes?"
        description="You have unsaved edits in the current stage. Switching stages now will discard unsaved form edits."
        confirmLabel="Discard & Switch Stage"
        cancelLabel="Stay Here"
        danger
      />

      {/* Archive Campaign Confirmation */}
      <ConfirmDialog
        open={archiveConfirmOpen}
        onClose={() => setArchiveConfirmOpen(false)}
        onConfirm={async () => {
          await archiveMutation.mutateAsync();
        }}
        title="Archive Campaign"
        description={`Archive "${campaign.title}"? Linked assets remain preserved in Assets & Storage.`}
        confirmLabel="Archive Campaign"
        loading={archiveMutation.isPending}
      />

      <EditCampaignDialog
        campaign={campaign}
        open={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        onSave={async (dto) => {
          await updateMutation.mutateAsync(dto);
          addToast({ type: 'success', message: 'Campaign updated.' });
        }}
      />

      {/* Delete Campaign Confirmation */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={async () => {
          await deleteMutation.mutateAsync();
        }}
        title="Delete Campaign"
        description={`Permanently delete "${campaign.title}"? This action cannot be undone.`}
        confirmLabel="Delete Campaign"
        danger
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
