import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  CampaignItem,
  CampaignStage,
  ContentStatus,
  ContentPlatform,
  TaskPriority,
} from '@corviin-hub/shared';
import { CampaignsSummaryStrip } from '../features/campaigns/components/CampaignsSummaryStrip';
import { CampaignsKpiOverview } from '../features/campaigns/components/CampaignsKpiOverview';
import { CampaignsTableView } from '../features/campaigns/components/CampaignsTableView';
import { CampaignsBoardView } from '../features/campaigns/components/CampaignsBoardView';
import { CampaignsGridView } from '../features/campaigns/components/CampaignsGridView';
import { CampaignCard } from '../features/campaigns/components/CampaignCard';
import { CampaignStageStepper } from '../features/campaigns/components/CampaignStageStepper';
import { CampaignDetailHeader } from '../features/campaigns/components/CampaignDetailHeader';
import { StageWorkspace } from '../features/campaigns/components/StageWorkspace';
import { CampaignStageAssetsPanel } from '../features/campaigns/components/CampaignStageAssetsPanel';
import { CampaignTasksSection } from '../features/campaigns/components/CampaignTasksSection';
import { AdvanceStageDialog } from '../features/campaigns/components/AdvanceStageDialog';
import { CampaignsPage } from '../features/campaigns/CampaignsPage';
import { CampaignDetailPage } from '../features/campaigns/CampaignDetailPage';
import { useAppStore } from '../lib/store';
import * as campaignsService from '../services/campaigns';

const mockCampaign: CampaignItem = {
  id: 'cmp-tech-001',
  workspaceId: 'ws-tech-0001-0000-000000000001',
  title: 'Corviin CRM v2.0 Launch Video & Demo Sprint',
  description: 'Comprehensive product walkthrough highlighting zero-animation speed and enterprise APIs.',
  stage: CampaignStage.SCRIPTING_PLANNING,
  ownerId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  startDate: '2026-11-01T09:00:00.000Z',
  targetPublishDate: '2026-11-20T17:00:00.000Z',
  platform: ContentPlatform.YOUTUBE,
  priority: TaskPriority.HIGH,
  status: ContentStatus.IN_PROGRESS,
  progressPercent: 35,
  objective: 'Demonstrate zero animation speed',
  targetAudience: 'Engineering Leaders',
  conceptNotes: 'Focus on sub-second interactions',
  referenceLinks: ['https://linear.app'],
  scripts: [
    {
      id: 'scr-1',
      versionNumber: 1,
      content: 'Script content body',
      hook: 'Stop waiting for slow animations',
      status: 'DRAFT',
      authorId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      authorName: 'Anant',
      timestamp: '2026-11-04T12:00:00.000Z',
    },
  ],
  footageChecklist: [
    { id: 'ftg-1', label: 'Screen recording of Kanban', category: 'SCREEN_RECORDING', status: 'DONE' },
  ],
  assetLinks: [
    {
      id: 'link-1',
      assetId: 'ast-1',
      campaignId: 'cmp-tech-001',
      workspaceId: 'ws-tech-0001-0000-000000000001',
      title: 'Studio Feed 4K',
      fileName: 'studio_4k.mp4',
      fileSize: 104857600,
      mimeType: 'video/mp4',
      category: 'RAW_FOOTAGE',
      stage: CampaignStage.RECORDING_UPLOAD,
      url: 'https://cdn.corviin.com/studio_4k.mp4',
      uploadedBy: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      uploadedByName: 'Anant',
      createdAt: '2026-11-04T10:00:00.000Z',
    },
  ],
  stageHistory: [
    {
      id: 'sth-1',
      fromStage: CampaignStage.INITIAL_IDEA,
      toStage: CampaignStage.SCRIPTING_PLANNING,
      actorId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      actorName: 'Anant',
      timestamp: '2026-11-02T10:00:00.000Z',
      notes: 'Concept approved',
    },
  ],
  contentItems: [],
  rescheduleHistory: [],
  activity: [],
  createdAt: '2026-11-01T09:00:00.000Z',
  updatedAt: '2026-11-04T12:00:00.000Z',
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>{children}</BrowserRouter>
    </QueryClientProvider>
  );
}

describe('Feature 08 — Campaigns', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('CampaignsSummaryStrip', () => {
    it('renders overview counts across all 5 stages', () => {
      render(<CampaignsSummaryStrip campaigns={[mockCampaign]} />);

      expect(screen.getByText('All Campaigns')).toBeInTheDocument();
      expect(screen.getAllByText('1').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('1. Ideation')).toBeInTheDocument();
      expect(screen.getByText('2. Scripting')).toBeInTheDocument();
      expect(screen.getByText('3 & 4. Production')).toBeInTheDocument();
      expect(screen.getByText('5. Published')).toBeInTheDocument();
    });
  });

  describe('CampaignsKpiOverview', () => {
    it('renders 6 KPI cards and supports interactive filter selection', () => {
      const onSelectKpi = vi.fn();
      render(
        <CampaignsKpiOverview
          campaigns={[mockCampaign]}
          activeFilter="ACTIVE"
          onSelectKpi={onSelectKpi}
        />,
      );

      expect(screen.getByText('Total Campaigns')).toBeInTheDocument();
      expect(screen.getByText('Active Campaigns')).toBeInTheDocument();
      expect(screen.getByText('Planning')).toBeInTheDocument();
      expect(screen.getByText('Completed')).toBeInTheDocument();
      expect(screen.getByText('On Hold')).toBeInTheDocument();
      expect(screen.getByText('Upcoming')).toBeInTheDocument();

      fireEvent.click(screen.getByText('Planning'));
      expect(onSelectKpi).toHaveBeenCalledWith('PLANNING');
    });
  });

  describe('CampaignCard & CampaignsGridView', () => {
    it('renders card with platform, stage, progress bar, and dates', () => {
      render(
        <BrowserRouter>
          <CampaignCard
            campaign={mockCampaign}
            getMemberName={() => 'Anant'}
          />
        </BrowserRouter>,
      );

      expect(screen.getByText('Corviin CRM v2.0 Launch Video & Demo Sprint')).toBeInTheDocument();
      expect(screen.getByText('YOUTUBE')).toBeInTheDocument();
      expect(screen.getByText('Stage 2: Scripting & Planning')).toBeInTheDocument();
      expect(screen.getByText('35%')).toBeInTheDocument();
      expect(screen.getByText('Anant')).toBeInTheDocument();
    });

    it('renders campaigns grid with multiple items', () => {
      render(
        <BrowserRouter>
          <CampaignsGridView
            campaigns={[mockCampaign]}
            getMemberName={() => 'Anant'}
          />
        </BrowserRouter>,
      );

      expect(screen.getByText('Corviin CRM v2.0 Launch Video & Demo Sprint')).toBeInTheDocument();
    });
  });

  describe('CampaignDetailHeader', () => {
    it('renders human-readable status, platform, and next stage CTA without raw enums', () => {
      render(
        <BrowserRouter>
          <CampaignDetailHeader
            campaign={mockCampaign}
            ownerName="Anant"
            workspaceName="Corviin Tech"
            saveStatus="saved"
            onAdvanceStageClick={vi.fn()}
            onArchiveClick={vi.fn()}
            onDeleteClick={vi.fn()}
          />
        </BrowserRouter>,
      );

      expect(screen.getByText('In Progress')).toBeInTheDocument();
      expect(screen.getByText('Stage 2: Scripting & Planning')).toBeInTheDocument();
      expect(
        screen.getByText('Continue to Stage 3 — Recording & Asset Upload'),
      ).toBeInTheDocument();
      expect(screen.queryByText('SCRIPTING_PLANNING')).not.toBeInTheDocument();
      expect(screen.queryByText('IN_PROGRESS')).not.toBeInTheDocument();
    });
  });

  describe('CampaignStageStepper', () => {
    it('renders all 5 stages in order and highlights the active viewed stage', () => {
      const onStageSelect = vi.fn();
      render(
        <CampaignStageStepper
          currentStage={CampaignStage.SCRIPTING_PLANNING}
          selectedStage={CampaignStage.SCRIPTING_PLANNING}
          onStageSelect={onStageSelect}
        />,
      );

      expect(screen.getByText('Initial Idea')).toBeInTheDocument();
      expect(screen.getByText('Scripting & Planning')).toBeInTheDocument();
      expect(screen.getByText('Recording & Asset Upload')).toBeInTheDocument();
      expect(screen.getByText('Editing & Final Asset')).toBeInTheDocument();
      expect(screen.getByText('Posting & Completion')).toBeInTheDocument();

      fireEvent.click(screen.getByText('Initial Idea'));
      expect(onStageSelect).toHaveBeenCalledWith(CampaignStage.INITIAL_IDEA);
    });
  });

  describe('StageWorkspace (Stage 2: 10-Section Scripting & Planning)', () => {
    it('renders all 10 required sections, defaults Full Script and Scene Plan open, and approves scripts', async () => {
      const onUpdateScriptStatus = vi.fn().mockResolvedValue(undefined);
      const mockProfiles = [
        {
          id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
          displayName: 'Anant',
          initials: 'AN',
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-01T00:00:00.000Z',
        },
      ];

      render(
        <StageWorkspace
          campaign={mockCampaign}
          viewedStage={CampaignStage.SCRIPTING_PLANNING}
          profiles={mockProfiles}
          currentActorId="a1b2c3d4-e5f6-7890-abcd-ef1234567890"
          currentActorName="Anant"
          onJumpToCurrentStage={vi.fn()}
          onSaveCampaign={vi.fn().mockResolvedValue(undefined)}
          onAddScriptVersion={vi.fn().mockResolvedValue(undefined)}
          onUpdateScriptStatus={onUpdateScriptStatus}
          onUpdateFootageChecklist={vi.fn().mockResolvedValue(undefined)}
          onDirtyChange={vi.fn()}
          isSaving={false}
        />,
      );

      expect(screen.getByText(/sections completed/)).toBeInTheDocument();
      expect(screen.getByText('01 — Creative Concept')).toBeInTheDocument();
      expect(screen.getByText('02 — Target Audience')).toBeInTheDocument();
      expect(screen.getByText('03 — Main Message')).toBeInTheDocument();
      expect(screen.getByText('04 — Full Script')).toBeInTheDocument();
      expect(screen.getByText('05 — Scene-by-Scene Visual Plan')).toBeInTheDocument();
      expect(screen.getByText('06 — Editing & Sound')).toBeInTheDocument();
      expect(screen.getByText('07 — Caption')).toBeInTheDocument();
      expect(screen.getByText('08 — CTA')).toBeInTheDocument();
      expect(screen.getByText('09 — Hashtags')).toBeInTheDocument();
      expect(screen.getByText('10 — Research & Fact-Check Notes')).toBeInTheDocument();

      // Sections 4 & 5 expanded by default
      expect(screen.getByDisplayValue('Script content body')).toBeInTheDocument();
      expect(screen.getByText('Add First Scene')).toBeInTheDocument();

      // Add a scene in Scene-by-Scene Visual Plan
      fireEvent.click(screen.getByText('Add First Scene'));
      expect(screen.getAllByText('Scene 1').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByDisplayValue('Scene 1')).toBeInTheDocument();

      // Approve script revision
      fireEvent.click(screen.getByText('Approve'));
      await waitFor(() => {
        expect(onUpdateScriptStatus).toHaveBeenCalledWith(
          'scr-1',
          expect.objectContaining({ status: 'APPROVED' }),
        );
      });
    });
  });

  describe('CampaignStageAssetsPanel', () => {
    it('displays stage-relevant assets and confirms unlinking', async () => {
      const onUnlink = vi.fn().mockResolvedValue(undefined);
      const Wrapper = createWrapper();

      render(
        <Wrapper>
          <CampaignStageAssetsPanel
            campaign={mockCampaign}
            viewedStage={CampaignStage.RECORDING_UPLOAD}
            workspaceId="ws-tech-0001-0000-000000000001"
            currentActorId="a1b2c3d4-e5f6-7890-abcd-ef1234567890"
            currentActorName="Anant"
            onLinkAsset={vi.fn().mockResolvedValue(undefined)}
            onUnlinkAsset={onUnlink}
          />
        </Wrapper>,
      );

      expect(screen.getByText('Studio Feed 4K')).toBeInTheDocument();

      fireEvent.click(screen.getByText('Unlink'));
      expect(screen.getByText('Unlink Asset from Campaign')).toBeInTheDocument();
      fireEvent.click(screen.getByText('Unlink File'));

      await waitFor(() => {
        expect(onUnlink).toHaveBeenCalledWith('link-1');
      });
    });
  });

  describe('CampaignTasksSection', () => {
    it('creates stage-scoped tasks via shared task engine', async () => {
      const onCreateTask = vi.fn().mockResolvedValue(undefined);
      const profiles = [
        {
          id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
          displayName: 'Anant',
          initials: 'AN',
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-01T00:00:00.000Z',
        },
      ];

      render(
        <CampaignTasksSection
          campaignId={mockCampaign.id}
          viewedStage={CampaignStage.SCRIPTING_PLANNING}
          defaultDeadline={mockCampaign.targetPublishDate}
          defaultAssigneeId={mockCampaign.ownerId}
          tasks={[]}
          profiles={profiles}
          isLoading={false}
          onCreateTask={onCreateTask}
          onToggleTaskComplete={vi.fn().mockResolvedValue(undefined)}
        />,
      );

      fireEvent.click(screen.getByText('Add Task'));
      fireEvent.change(
        screen.getByPlaceholderText('e.g., Finalize hook & B-roll checklist'),
        { target: { value: 'Review scene timings' } },
      );
      fireEvent.click(screen.getByText('Create Stage Task'));

      await waitFor(() => {
        expect(onCreateTask).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Review scene timings',
            stage: CampaignStage.SCRIPTING_PLANNING,
          }),
        );
      });
    });
  });

  describe('AdvanceStageDialog', () => {
    it('blocks advancing to recording when script is not approved', () => {
      const unapprovedCampaign: CampaignItem = {
        ...mockCampaign,
        scriptApproved: false,
        scripts: [{ ...mockCampaign.scripts![0], status: 'DRAFT' }],
      };

      render(
        <AdvanceStageDialog
          open={true}
          onClose={vi.fn()}
          campaign={unapprovedCampaign}
          targetStage={CampaignStage.RECORDING_UPLOAD}
          onConfirm={vi.fn().mockResolvedValue(undefined)}
        />,
      );

      expect(screen.getByText('Stage requirement pending')).toBeInTheDocument();
      expect(
        screen.getByText(/Approve a script revision in Stage 2/),
      ).toBeInTheDocument();
    });

    it('allows advancing to recording when script is approved', async () => {
      const approvedCampaign: CampaignItem = {
        ...mockCampaign,
        scriptApproved: true,
      };

      const onConfirm = vi.fn().mockResolvedValue(undefined);

      render(
        <AdvanceStageDialog
          open={true}
          onClose={vi.fn()}
          campaign={approvedCampaign}
          targetStage={CampaignStage.RECORDING_UPLOAD}
          onConfirm={onConfirm}
        />,
      );

      expect(screen.getByText('Stage requirement satisfied')).toBeInTheDocument();

      fireEvent.click(screen.getByText('Continue to Recording & Asset Upload'));

      await waitFor(() => {
        expect(onConfirm).toHaveBeenCalledWith(undefined);
      });
    });
  });

  describe('CampaignsPage', () => {
    it('fetches and displays campaigns in grid, list, and board views', async () => {
      vi.spyOn(campaignsService, 'fetchCampaigns').mockResolvedValue([mockCampaign]);

      const Wrapper = createWrapper();
      render(
        <Wrapper>
          <CampaignsPage />
        </Wrapper>,
      );

      await waitFor(() => {
        expect(screen.getByText('Corviin CRM v2.0 Launch Video & Demo Sprint')).toBeInTheDocument();
      });

      // Switch to List View
      const listBtn = screen.getByLabelText('List View');
      fireEvent.click(listBtn);

      expect(screen.getByText('Campaign Title')).toBeInTheDocument();
      expect(screen.getByText('Platform')).toBeInTheDocument();
      expect(screen.getByText('Workspace')).toBeInTheDocument();

      // Switch to Grid View
      const gridBtn = screen.getByLabelText('Grid View');
      fireEvent.click(gridBtn);

      expect(screen.getByText('Stage 2: Scripting & Planning')).toBeInTheDocument();
    });
  });

  describe('CampaignDetailPage integration', () => {
    it('fetches campaign and tasks with (workspaceId, campaignId) order and renders unified workspace', async () => {
      useAppStore.setState({
        selectedWorkspaceId: 'ws-real-0002-0000-000000000002',
        selectedProfileId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      });

      const createdCampaign: CampaignItem = {
        ...mockCampaign,
        id: 'cmp-new-999',
        workspaceId: 'ws-real-0002-0000-000000000002',
        stage: CampaignStage.INITIAL_IDEA,
      };

      const fetchByIdSpy = vi
        .spyOn(campaignsService, 'fetchCampaignById')
        .mockResolvedValue(createdCampaign);
      const fetchTasksSpy = vi
        .spyOn(campaignsService, 'fetchCampaignTasks')
        .mockResolvedValue([]);

      const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });

      render(
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={['/app/campaigns/cmp-new-999']}>
            <Routes>
              <Route path="/app/campaigns/:campaignId" element={<CampaignDetailPage />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>,
      );

      await waitFor(() => {
        expect(fetchByIdSpy).toHaveBeenCalledWith(
          'ws-real-0002-0000-000000000002',
          'cmp-new-999',
        );
      });
      expect(fetchTasksSpy).toHaveBeenCalledWith(
        'ws-real-0002-0000-000000000002',
        'cmp-new-999',
      );
      expect(
        await screen.findByText('Stage 1 — Initial Idea & Campaign Brief'),
      ).toBeInTheDocument();
    });
  });
});
