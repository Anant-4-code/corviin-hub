import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
  Optional,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CampaignItem,
  ContentEventItem,
  CreateCampaignDto,
  UpdateCampaignDto,
  AdvanceCampaignStageDto,
  CreateScriptVersionDto,
  UpdateScriptStatusDto,
  UpdateFootageChecklistDto,
  LinkCampaignAssetDto,
  CreateCampaignTaskDto,
  CreateContentEventDto,
  RescheduleContentEventDto,
  MarkContentPublishedDto,
  CampaignAssetLink,
  ScriptVersion,
  FootageChecklistItem,
  CampaignStageHistoryItem,
  CampaignStage,
  ContentEventType,
  ContentStatus,
  ContentPlatform,
  TaskPriority,
  TaskStatus,
  RescheduleEvent,
  TaskItem,
} from '@corviin-hub/shared';
import { TasksService } from '../tasks/tasks.service';

const STAGE_LABELS: Record<CampaignStage, string> = {
  [CampaignStage.INITIAL_IDEA]: 'Initial Idea',
  [CampaignStage.SCRIPTING_PLANNING]: 'Scripting & Planning',
  [CampaignStage.RECORDING_UPLOAD]: 'Recording & Asset Upload',
  [CampaignStage.EDITING_FINAL]: 'Editing & Final Asset',
  [CampaignStage.POSTING_COMPLETION]: 'Posting & Completion',
};

@Injectable()
export class CampaignsService implements OnModuleInit {
  private readonly logger = new Logger(CampaignsService.name);
  private writeChain: Promise<void> = Promise.resolve();

  constructor(
    private readonly tasksService: TasksService,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  private campaigns: CampaignItem[] = [];

  async onModuleInit(): Promise<void> {
    if (!this.prisma?.getConnectionStatus()) return;
    try {
      const rows = await this.prisma.campaign.findMany({
        include: {
          scripts: true,
          footageChecklist: true,
          stageHistory: true,
          assetLinks: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      const extRows = await this.prisma.auditEvent.findMany({
        where: { entityType: 'CAMPAIGN_EXTENDED_STATE' },
      });
      const extMap = new Map<string, Record<string, any>>();
      for (const ext of extRows) {
        if (ext.newValues && typeof ext.newValues === 'object') {
          extMap.set(ext.entityId, ext.newValues as Record<string, any>);
        }
      }

      this.campaigns = rows.map((row) => {
        const ext = extMap.get(row.id) || {};
        return {
          id: row.id,
          workspaceId: row.workspaceId,
          title: row.title,
          description: row.description,
          stage: row.stage as CampaignStage,
          ownerId: row.ownerId,
          startDate: row.startDate.toISOString(),
          targetPublishDate: row.targetPublishDate.toISOString(),
          actualPublishDate: row.actualPublishDate?.toISOString(),
          platform: row.platform as ContentPlatform,
          priority: row.priority as TaskPriority,
          status: row.status as ContentStatus,
          progressPercent: row.progressPercent,
          objective: row.objective || undefined,
          targetAudience: row.targetAudience || undefined,
          conceptNotes: row.conceptNotes || undefined,
          referenceLinks: row.referenceLinks || [],
          workingTitle: row.workingTitle || ext.workingTitle || undefined,
          conceptSummary: row.conceptSummary || ext.conceptSummary || undefined,
          targetPlatformNotes: row.targetPlatformNotes || ext.targetPlatformNotes || undefined,
          ideaReviewedBy: row.ideaReviewedBy || ext.ideaReviewedBy || undefined,
          finalTopic: row.finalTopic || undefined,
          scriptApproved: row.scriptApproved,
          scriptReviewerId: row.scriptReviewerId || undefined,
          scriptingData: (row.scriptingData as any) || ext.scriptingData || undefined,
          scripts: (row.scripts || []).map((s) => ({
            id: s.id,
            versionNumber: s.versionNumber,
            content: s.content,
            hook: s.hook || undefined,
            shotBreakdown: s.shotBreakdown || undefined,
            cta: s.cta || undefined,
            caption: s.caption || undefined,
            hashtags: s.hashtags || [],
            authorId: s.authorId,
            authorName: s.authorName,
            status: s.status as ScriptVersion['status'],
            feedback: s.feedback || undefined,
            timestamp: s.timestamp.toISOString(),
          })),
          recordingDate: row.recordingDate?.toISOString(),
          recordingLocation: row.recordingLocation || undefined,
          recordingNotes: row.recordingNotes || ext.recordingNotes || undefined,
          footageChecklist: (row.footageChecklist || []).map((f) => ({
            id: f.id,
            label: f.label,
            category: f.category as FootageChecklistItem['category'],
            status: f.status as FootageChecklistItem['status'],
            notes: f.notes || undefined,
          })),
          retakeNotes: row.retakeNotes || undefined,
          editorId: row.editorId || undefined,
          editingInstructions: row.editingInstructions || undefined,
          aspectRatio: row.aspectRatio || undefined,
          finalAssetApproved: row.finalAssetApproved,
          finalAssetUrl: row.finalAssetUrl || undefined,
          revisionRequests: row.revisionRequests || [],
          editingRevisions: (row.editingRevisions as any) || ext.editingRevisions || undefined,
          scheduledDate: row.scheduledDate?.toISOString(),
          publicUrl: row.publicUrl || undefined,
          publishingOwnerId: row.publishingOwnerId || undefined,
          publishedProofUrl: row.publishedProofUrl || undefined,
          completionDate: row.completionDate?.toISOString(),
          performanceNotes: row.performanceNotes || undefined,
          publishingNotes: row.publishingNotes || ext.publishingNotes || undefined,
          publishChecklist: (row.publishChecklist as any) || ext.publishChecklist || undefined,
          campaignMetrics: (row.campaignMetrics as any) || ext.campaignMetrics || undefined,
          assetLinks: (row.assetLinks || []).map((a) => ({
            id: a.id,
            assetId: a.assetId,
            campaignId: a.campaignId,
            workspaceId: a.workspaceId,
            title: a.title,
            fileName: a.fileName,
            fileSize: a.fileSize,
            mimeType: a.mimeType,
            category: a.category as CampaignAssetLink['category'],
            stage: a.stage as CampaignStage,
            url: a.url,
            uploadedBy: a.uploadedBy,
            uploadedByName: a.uploadedByName,
            isFinalApproved: a.isFinalApproved,
            createdAt: a.createdAt.toISOString(),
          })),
          stageHistory: (row.stageHistory || []).map((h) => ({
            id: h.id,
            fromStage: h.fromStage as CampaignStage,
            toStage: h.toStage as CampaignStage,
            actorId: h.actorId,
            actorName: h.actorName,
            notes: h.notes || undefined,
            timestamp: h.timestamp.toISOString(),
          })),
          contentItems: ext.contentItems || [],
          rescheduleHistory: ext.rescheduleHistory || [],
          activity: ext.activity || [],
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        };
      });

      this.logger.log(`Hydrated ${this.campaigns.length} campaigns from PostgreSQL.`);
    } catch (err: any) {
      this.logger.warn(`Failed to hydrate campaigns from PostgreSQL: ${err?.message || err}`);
    }
  }

  private queuePersist(campaign: CampaignItem): void {
    if (!this.prisma?.getConnectionStatus()) return;
    const snapshot: CampaignItem = JSON.parse(JSON.stringify(campaign));
    this.writeChain = this.writeChain
      .then(() => this.persistCampaignSnapshot(snapshot))
      .catch((err) => {
        this.logger.error(`Failed to persist campaign ${snapshot.id}: ${err?.message || err}`);
      });
  }

  private async persistCampaignSnapshot(c: CampaignItem): Promise<void> {
    if (!this.prisma?.getConnectionStatus()) return;

    await this.prisma.campaign.upsert({
      where: { id: c.id },
      create: {
        id: c.id,
        workspaceId: c.workspaceId,
        title: c.title,
        description: c.description,
        stage: c.stage,
        ownerId: c.ownerId,
        startDate: new Date(c.startDate),
        targetPublishDate: new Date(c.targetPublishDate),
        actualPublishDate: c.actualPublishDate ? new Date(c.actualPublishDate) : null,
        platform: c.platform,
        priority: c.priority,
        status: c.status,
        progressPercent: c.progressPercent,
        objective: c.objective ?? null,
        targetAudience: c.targetAudience ?? null,
        conceptNotes: c.conceptNotes ?? null,
        referenceLinks: c.referenceLinks || [],
        workingTitle: c.workingTitle ?? null,
        conceptSummary: c.conceptSummary ?? null,
        targetPlatformNotes: c.targetPlatformNotes ?? null,
        ideaReviewedBy: c.ideaReviewedBy ?? null,
        finalTopic: c.finalTopic ?? null,
        scriptApproved: Boolean(c.scriptApproved),
        scriptReviewerId: c.scriptReviewerId ?? null,
        scriptingData: (c.scriptingData as any) ?? undefined,
        recordingDate: c.recordingDate ? new Date(c.recordingDate) : null,
        recordingLocation: c.recordingLocation ?? null,
        retakeNotes: c.retakeNotes ?? null,
        recordingNotes: c.recordingNotes ?? null,
        editorId: c.editorId ?? null,
        editingInstructions: c.editingInstructions ?? null,
        aspectRatio: c.aspectRatio ?? null,
        finalAssetApproved: Boolean(c.finalAssetApproved),
        finalAssetUrl: c.finalAssetUrl ?? null,
        revisionRequests: c.revisionRequests || [],
        editingRevisions: (c.editingRevisions as any) ?? undefined,
        scheduledDate: c.scheduledDate ? new Date(c.scheduledDate) : null,
        publicUrl: c.publicUrl ?? null,
        publishingOwnerId: c.publishingOwnerId ?? null,
        publishedProofUrl: c.publishedProofUrl ?? null,
        completionDate: c.completionDate ? new Date(c.completionDate) : null,
        performanceNotes: c.performanceNotes ?? null,
        publishingNotes: c.publishingNotes ?? null,
        publishChecklist: (c.publishChecklist as any) ?? undefined,
        campaignMetrics: (c.campaignMetrics as any) ?? undefined,
        createdAt: new Date(c.createdAt),
      },
      update: {
        title: c.title,
        description: c.description,
        stage: c.stage,
        ownerId: c.ownerId,
        startDate: new Date(c.startDate),
        targetPublishDate: new Date(c.targetPublishDate),
        actualPublishDate: c.actualPublishDate ? new Date(c.actualPublishDate) : null,
        platform: c.platform,
        priority: c.priority,
        status: c.status,
        progressPercent: c.progressPercent,
        objective: c.objective ?? null,
        targetAudience: c.targetAudience ?? null,
        conceptNotes: c.conceptNotes ?? null,
        referenceLinks: c.referenceLinks || [],
        workingTitle: c.workingTitle ?? null,
        conceptSummary: c.conceptSummary ?? null,
        targetPlatformNotes: c.targetPlatformNotes ?? null,
        ideaReviewedBy: c.ideaReviewedBy ?? null,
        finalTopic: c.finalTopic ?? null,
        scriptApproved: Boolean(c.scriptApproved),
        scriptReviewerId: c.scriptReviewerId ?? null,
        scriptingData: (c.scriptingData as any) ?? undefined,
        recordingDate: c.recordingDate ? new Date(c.recordingDate) : null,
        recordingLocation: c.recordingLocation ?? null,
        retakeNotes: c.retakeNotes ?? null,
        recordingNotes: c.recordingNotes ?? null,
        editorId: c.editorId ?? null,
        editingInstructions: c.editingInstructions ?? null,
        aspectRatio: c.aspectRatio ?? null,
        finalAssetApproved: Boolean(c.finalAssetApproved),
        finalAssetUrl: c.finalAssetUrl ?? null,
        revisionRequests: c.revisionRequests || [],
        editingRevisions: (c.editingRevisions as any) ?? undefined,
        scheduledDate: c.scheduledDate ? new Date(c.scheduledDate) : null,
        publicUrl: c.publicUrl ?? null,
        publishingOwnerId: c.publishingOwnerId ?? null,
        publishedProofUrl: c.publishedProofUrl ?? null,
        completionDate: c.completionDate ? new Date(c.completionDate) : null,
        performanceNotes: c.performanceNotes ?? null,
        publishingNotes: c.publishingNotes ?? null,
        publishChecklist: (c.publishChecklist as any) ?? undefined,
        campaignMetrics: (c.campaignMetrics as any) ?? undefined,
      },
    });

    await this.prisma.campaignScript.deleteMany({ where: { campaignId: c.id } });
    if (c.scripts && c.scripts.length > 0) {
      await this.prisma.campaignScript.createMany({
        data: c.scripts.map((s) => ({
          id: s.id,
          campaignId: c.id,
          versionNumber: s.versionNumber,
          content: s.content,
          hook: s.hook ?? null,
          shotBreakdown: s.shotBreakdown ?? null,
          cta: s.cta ?? null,
          caption: s.caption ?? null,
          hashtags: s.hashtags || [],
          authorId: s.authorId,
          authorName: s.authorName,
          status: s.status,
          feedback: s.feedback ?? null,
          timestamp: new Date(s.timestamp),
        })),
      });
    }

    await this.prisma.campaignFootageItem.deleteMany({ where: { campaignId: c.id } });
    if (c.footageChecklist && c.footageChecklist.length > 0) {
      await this.prisma.campaignFootageItem.createMany({
        data: c.footageChecklist.map((f) => ({
          id: f.id,
          campaignId: c.id,
          label: f.label,
          category: f.category,
          status: f.status,
          notes: f.notes ?? null,
        })),
      });
    }

    await this.prisma.campaignStageHistory.deleteMany({ where: { campaignId: c.id } });
    if (c.stageHistory && c.stageHistory.length > 0) {
      await this.prisma.campaignStageHistory.createMany({
        data: c.stageHistory.map((h) => ({
          id: h.id,
          campaignId: c.id,
          fromStage: h.fromStage,
          toStage: h.toStage,
          actorId: h.actorId,
          actorName: h.actorName,
          notes: h.notes ?? null,
          timestamp: new Date(h.timestamp),
        })),
      });
    }

    await this.prisma.campaignAssetLink.deleteMany({ where: { campaignId: c.id } });
    if (c.assetLinks && c.assetLinks.length > 0) {
      await this.prisma.campaignAssetLink.createMany({
        data: c.assetLinks.map((a) => ({
          id: a.id,
          campaignId: c.id,
          assetId: a.assetId,
          workspaceId: a.workspaceId,
          title: a.title,
          fileName: a.fileName,
          fileSize: a.fileSize,
          mimeType: a.mimeType,
          category: a.category,
          stage: a.stage,
          url: a.url,
          uploadedBy: a.uploadedBy,
          uploadedByName: a.uploadedByName,
          isFinalApproved: Boolean(a.isFinalApproved),
          createdAt: new Date(a.createdAt),
        })),
      });
    }

    const extendedPayload = {
      workingTitle: c.workingTitle ?? null,
      conceptSummary: c.conceptSummary ?? null,
      targetPlatformNotes: c.targetPlatformNotes ?? null,
      ideaReviewedBy: c.ideaReviewedBy ?? null,
      scriptingData: c.scriptingData ?? null,
      recordingNotes: c.recordingNotes ?? null,
      editingRevisions: c.editingRevisions ?? null,
      publishingNotes: c.publishingNotes ?? null,
      publishChecklist: c.publishChecklist ?? null,
      campaignMetrics: c.campaignMetrics ?? null,
      contentItems: c.contentItems ?? [],
      rescheduleHistory: c.rescheduleHistory ?? [],
      activity: c.activity ?? [],
    };

    await this.prisma.auditEvent.upsert({
      where: { id: `cmp-ext-${c.id}` },
      create: {
        id: `cmp-ext-${c.id}`,
        workspaceId: c.workspaceId,
        actorId: c.ownerId || 'system',
        actorName: 'Campaign Workspace',
        entityType: 'CAMPAIGN_EXTENDED_STATE',
        entityId: c.id,
        action: 'UPDATED',
        newValues: extendedPayload as any,
      },
      update: {
        newValues: extendedPayload as any,
      },
    });
  }

  private queueDelete(id: string): void {
    if (!this.prisma?.getConnectionStatus()) return;
    this.writeChain = this.writeChain
      .then(async () => {
        await this.prisma!.campaign.deleteMany({ where: { id } });
        await this.prisma!.auditEvent.deleteMany({ where: { id: `cmp-ext-${id}` } });
      })
      .catch((err) => {
        this.logger.error(`Failed to delete campaign ${id}: ${err?.message || err}`);
      });
  }

  private calculateProgress(campaign: CampaignItem): number {
    if (campaign.stage === CampaignStage.POSTING_COMPLETION && campaign.status === ContentStatus.PUBLISHED) {
      return 100;
    }

    let score = 0;

    // Stage 1: Initial Idea (up to 20%)
    if (campaign.title?.trim() && campaign.description?.trim()) score += 10;
    if (campaign.objective?.trim() || campaign.conceptNotes?.trim() || campaign.targetAudience?.trim()) {
      score += 10;
    }

    // Stage 2: Scripting & Planning (up to 20%)
    const hasScriptWork =
      Boolean(campaign.finalTopic?.trim()) ||
      Boolean(campaign.scriptingData?.fullScript?.scriptText?.trim()) ||
      (campaign.scriptingData?.scenes?.length ?? 0) > 0 ||
      (campaign.scripts?.length ?? 0) > 0;
    if (hasScriptWork) score += 10;
    const isScriptApproved =
      Boolean(campaign.scriptApproved) ||
      Boolean(campaign.scripts?.some((s) => s.status === 'APPROVED'));
    if (isScriptApproved) score += 10;

    // Stage 3: Recording & Asset Upload (up to 20%)
    const hasFootageDone = (campaign.footageChecklist?.filter((f) => f.status === 'DONE').length ?? 0) > 0;
    const hasRawAssets = (campaign.assetLinks?.some((a) =>
      a.category === 'RAW_FOOTAGE' || a.category === 'AUDIO_VO' || a.category === 'IMAGES',
    )) ?? false;
    if (hasFootageDone || hasRawAssets) score += 20;

    // Stage 4: Editing & Final Asset (up to 20%)
    const hasEditWork =
      Boolean(campaign.editingInstructions?.trim()) ||
      (campaign.editingRevisions?.length ?? 0) > 0 ||
      (campaign.assetLinks?.some((a) => a.category === 'DRAFT_EDITS') ?? false);
    if (hasEditWork) score += 10;
    const isFinalApproved =
      Boolean(campaign.finalAssetApproved) ||
      Boolean(campaign.assetLinks?.some((a) => a.isFinalApproved || a.category === 'FINAL_APPROVED'));
    if (isFinalApproved) score += 10;

    // Stage 5: Posting & Completion (up to 20%)
    if (campaign.publicUrl?.trim() || campaign.publishedProofUrl?.trim()) score += 15;
    if (campaign.completionDate || campaign.status === ContentStatus.PUBLISHED) score += 5;

    return Math.min(100, Math.max(0, score));
  }

  findAll(
    workspaceId: string,
    filter?: {
      stage?: string;
      status?: string;
      ownerId?: string;
      priority?: string;
      platform?: string;
      search?: string;
    },
  ): CampaignItem[] {
    let result = this.campaigns.filter((c) => c.workspaceId === workspaceId);

    if (filter?.stage) {
      result = result.filter((c) => c.stage === filter.stage);
    }
    if (filter?.status) {
      result = result.filter((c) => c.status === filter.status);
    }
    if (filter?.ownerId) {
      result = result.filter((c) => c.ownerId === filter.ownerId);
    }
    if (filter?.priority) {
      result = result.filter((c) => c.priority === filter.priority);
    }
    if (filter?.platform) {
      result = result.filter((c) => c.platform === filter.platform);
    }
    if (filter?.search) {
      const q = filter.search.toLowerCase();
      result = result.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          (c.objective && c.objective.toLowerCase().includes(q)),
      );
    }

    return result;
  }

  findOne(workspaceId: string, id: string): CampaignItem {
    const campaign = this.campaigns.find((c) => c.workspaceId === workspaceId && c.id === id);
    if (!campaign) {
      throw new NotFoundException(`Campaign ${id} not found in workspace ${workspaceId}`);
    }
    return campaign;
  }

  create(dto: CreateCampaignDto): CampaignItem {
    if (!dto.title || !dto.title.trim()) {
      throw new BadRequestException('Campaign title is required.');
    }
    if (!dto.description || !dto.description.trim()) {
      throw new BadRequestException('Campaign description is required.');
    }

    const newId = `cmp-${Date.now().toString(36)}`;
    const now = new Date().toISOString();

    const campaign: CampaignItem = {
      id: newId,
      workspaceId: dto.workspaceId,
      title: dto.title.trim(),
      description: dto.description.trim(),
      stage: dto.stage || CampaignStage.INITIAL_IDEA,
      ownerId: dto.ownerId,
      startDate: dto.startDate || now,
      targetPublishDate: dto.targetPublishDate || new Date(Date.now() + 86400000 * 14).toISOString(),
      platform: dto.platform || ContentPlatform.YOUTUBE,
      priority: dto.priority || TaskPriority.MEDIUM,
      status: ContentStatus.PLANNED,
      progressPercent: 0,

      objective: dto.objective,
      targetAudience: dto.targetAudience,
      conceptNotes: dto.conceptNotes,
      referenceLinks: dto.referenceLinks || [],

      scripts: [],
      footageChecklist: [],
      assetLinks: [],
      stageHistory: [
        {
          id: `sth-${Date.now()}`,
          fromStage: CampaignStage.INITIAL_IDEA,
          toStage: CampaignStage.INITIAL_IDEA,
          actorId: dto.ownerId,
          actorName: 'Acting Profile',
          timestamp: now,
          notes: 'Campaign created in Initial Idea stage.',
        },
      ],
      contentItems: [],
      rescheduleHistory: [],
      activity: [
        {
          id: `act-${Date.now()}`,
          action: 'Campaign created',
          actorName: 'Acting Profile',
          timestamp: now,
          details: `Created campaign "${dto.title}"`,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    this.campaigns.unshift(campaign);
    this.queuePersist(campaign);
    return campaign;
  }

  update(workspaceId: string, id: string, dto: UpdateCampaignDto): CampaignItem {
    const campaign = this.findOne(workspaceId, id);
    const { scriptingData, ...rest } = dto;
    Object.assign(campaign, rest);

    if (scriptingData) {
      campaign.scriptingData = {
        ...(campaign.scriptingData || {}),
        ...scriptingData,
      };
    }

    campaign.progressPercent = this.calculateProgress(campaign);
    campaign.updatedAt = new Date().toISOString();
    this.queuePersist(campaign);
    return campaign;
  }

  advanceStage(
    workspaceId: string,
    id: string,
    dto: AdvanceCampaignStageDto,
  ): CampaignItem {
    const campaign = this.findOne(workspaceId, id);

    // Enforce stage prerequisites
    if (dto.toStage === CampaignStage.SCRIPTING_PLANNING) {
      if (!campaign.title || !campaign.description) {
        throw new BadRequestException('Campaign title and description are required to enter Scripting & Planning.');
      }
    } else if (dto.toStage === CampaignStage.RECORDING_UPLOAD) {
      const hasApprovedScript =
        campaign.scriptApproved ||
        (campaign.scripts && campaign.scripts.some((s) => s.status === 'APPROVED'));
      if (!hasApprovedScript) {
        throw new BadRequestException(
          'Cannot advance to Recording & Asset Upload until the script is officially approved.',
        );
      }
    } else if (dto.toStage === CampaignStage.EDITING_FINAL) {
      const hasFootage =
        (campaign.assetLinks && campaign.assetLinks.some((a) => a.category === 'RAW_FOOTAGE' || a.category === 'AUDIO_VO')) ||
        (campaign.footageChecklist && campaign.footageChecklist.some((f) => f.status === 'DONE'));
      if (!hasFootage) {
        throw new BadRequestException(
          'Cannot advance to Editing & Final Asset without recorded footage checklist items or raw asset uploads.',
        );
      }
    } else if (dto.toStage === CampaignStage.POSTING_COMPLETION) {
      const hasApprovedAsset =
        campaign.finalAssetApproved ||
        (campaign.assetLinks && campaign.assetLinks.some((a) => a.isFinalApproved || a.category === 'FINAL_APPROVED'));
      if (!hasApprovedAsset) {
        throw new BadRequestException(
          'Cannot advance to Posting & Completion until the final edited asset is approved.',
        );
      }
    }

    const now = new Date().toISOString();
    const fromStage = campaign.stage;
    campaign.stage = dto.toStage;
    campaign.updatedAt = now;

    if (campaign.status === ContentStatus.PLANNED && dto.toStage !== CampaignStage.INITIAL_IDEA) {
      campaign.status = ContentStatus.IN_PROGRESS;
    }

    if (dto.toStage === CampaignStage.POSTING_COMPLETION && campaign.publicUrl?.trim()) {
      campaign.status = ContentStatus.PUBLISHED;
    }

    campaign.progressPercent = this.calculateProgress(campaign);

    const fromLabel = STAGE_LABELS[fromStage] || fromStage;
    const toLabel = STAGE_LABELS[dto.toStage] || dto.toStage;

    const historyRecord: CampaignStageHistoryItem = {
      id: `sth-${Date.now()}`,
      fromStage,
      toStage: dto.toStage,
      actorId: dto.actorId || 'acting-profile',
      actorName: dto.actorName || 'Acting Profile',
      timestamp: now,
      notes: dto.notes || `Moved from ${fromLabel} to ${toLabel}`,
    };

    if (!campaign.stageHistory) campaign.stageHistory = [];
    campaign.stageHistory.push(historyRecord);

    campaign.activity.push({
      id: `act-${Date.now()}`,
      action: `Moved to ${toLabel}`,
      actorName: dto.actorName || 'Acting Profile',
      timestamp: now,
      details: dto.notes || `Progressed from ${fromLabel} to ${toLabel}`,
    });

    this.queuePersist(campaign);
    return campaign;
  }

  // ==========================================
  // SCRIPT VERSIONING (Stage 2)
  // ==========================================

  addScriptVersion(
    workspaceId: string,
    id: string,
    dto: CreateScriptVersionDto,
  ): ScriptVersion {
    const campaign = this.findOne(workspaceId, id);
    if (!campaign.scripts) campaign.scripts = [];

    const now = new Date().toISOString();
    const nextVer = campaign.scripts.length + 1;

    const version: ScriptVersion = {
      id: `scr-${Date.now()}`,
      versionNumber: nextVer,
      content: dto.content,
      hook: dto.hook,
      shotBreakdown: dto.shotBreakdown,
      cta: dto.cta,
      caption: dto.caption,
      hashtags: dto.hashtags,
      authorId: dto.authorId || 'acting-profile',
      authorName: dto.authorName || 'Acting Profile',
      status: 'DRAFT',
      timestamp: now,
    };

    campaign.scripts.push(version);
    campaign.updatedAt = now;

    campaign.activity.push({
      id: `act-${Date.now()}`,
      action: `Created script revision v${nextVer}`,
      actorName: dto.authorName || 'Acting Profile',
      timestamp: now,
      details: dto.revisionNote || `Added script version ${nextVer}`,
    });

    this.queuePersist(campaign);
    return version;
  }

  updateScriptStatus(
    workspaceId: string,
    id: string,
    scriptId: string,
    dto: UpdateScriptStatusDto,
  ): ScriptVersion {
    const campaign = this.findOne(workspaceId, id);
    if (!campaign.scripts) {
      throw new NotFoundException(`No scripts found for campaign ${id}`);
    }

    const script = campaign.scripts.find((s) => s.id === scriptId);
    if (!script) {
      throw new NotFoundException(`Script version ${scriptId} not found`);
    }

    script.status = dto.status;
    script.feedback = dto.feedback;
    campaign.updatedAt = new Date().toISOString();

    if (dto.status === 'APPROVED') {
      campaign.scriptApproved = true;
      campaign.scriptReviewerId = dto.actorId;
    } else {
      campaign.scriptApproved = false;
    }
    campaign.progressPercent = this.calculateProgress(campaign);

    campaign.activity.push({
      id: `act-${Date.now()}`,
      action: dto.status === 'APPROVED' ? `Approved script v${script.versionNumber}` : `Requested changes on script v${script.versionNumber}`,
      actorName: dto.actorName || 'Acting Profile',
      timestamp: new Date().toISOString(),
      details: dto.feedback || `Script status updated to ${dto.status === 'APPROVED' ? 'Approved' : 'Changes Requested'}`,
    });

    this.queuePersist(campaign);
    return script;
  }

  // ==========================================
  // FOOTAGE CHECKLIST (Stage 3)
  // ==========================================

  updateFootageChecklist(
    workspaceId: string,
    id: string,
    dto: UpdateFootageChecklistDto,
  ): FootageChecklistItem[] {
    const campaign = this.findOne(workspaceId, id);
    campaign.footageChecklist = dto.items;
    campaign.progressPercent = this.calculateProgress(campaign);
    campaign.updatedAt = new Date().toISOString();

    campaign.activity.push({
      id: `act-${Date.now()}`,
      action: 'Updated footage checklist',
      actorName: 'Acting Profile',
      timestamp: new Date().toISOString(),
      details: `Updated ${dto.items.length} shot checklist items`,
    });

    this.queuePersist(campaign);
    return campaign.footageChecklist;
  }

  // ==========================================
  // ASSET LINKING & ISOLATION (Section 10)
  // ==========================================

  getCampaignAssets(workspaceId: string, id: string): CampaignAssetLink[] {
    const campaign = this.findOne(workspaceId, id);
    return campaign.assetLinks || [];
  }

  linkAsset(
    workspaceId: string,
    id: string,
    dto: LinkCampaignAssetDto,
  ): CampaignAssetLink {
    const campaign = this.findOne(workspaceId, id);
    if (!campaign.assetLinks) campaign.assetLinks = [];

    const now = new Date().toISOString();
    const linkId = `link-${Date.now()}`;
    const assetId = dto.assetId || `ast-${Date.now().toString(36)}`;

    const link: CampaignAssetLink = {
      id: linkId,
      assetId,
      campaignId: campaign.id,
      workspaceId,
      title: dto.title,
      fileName: dto.fileName,
      fileSize: dto.fileSize,
      mimeType: dto.mimeType,
      category: dto.category,
      stage: dto.stage,
      url: dto.url,
      uploadedBy: dto.uploadedBy || 'acting-profile',
      uploadedByName: dto.uploadedByName || 'Acting Profile',
      isFinalApproved: dto.isFinalApproved,
      createdAt: now,
    };

    campaign.assetLinks.unshift(link);
    if (dto.isFinalApproved || dto.category === 'FINAL_APPROVED') {
      campaign.finalAssetApproved = true;
      campaign.finalAssetUrl = dto.url;
    }
    campaign.progressPercent = this.calculateProgress(campaign);
    campaign.updatedAt = now;

    campaign.activity.push({
      id: `act-${Date.now()}`,
      action: 'Linked asset to campaign',
      actorName: dto.uploadedByName || 'Acting Profile',
      timestamp: now,
      details: `Linked "${dto.title}" in ${STAGE_LABELS[dto.stage] || dto.stage}`,
    });

    this.queuePersist(campaign);
    return link;
  }

  unlinkAsset(workspaceId: string, id: string, linkId: string): void {
    const campaign = this.findOne(workspaceId, id);
    if (!campaign.assetLinks) return;

    const index = campaign.assetLinks.findIndex((l) => l.id === linkId);
    if (index === -1) {
      throw new NotFoundException(`Asset link ${linkId} not found on campaign ${id}`);
    }

    const removed = campaign.assetLinks.splice(index, 1)[0];
    campaign.updatedAt = new Date().toISOString();

    campaign.activity.push({
      id: `act-${Date.now()}`,
      action: 'Unlinked asset from campaign',
      actorName: 'Acting Profile',
      timestamp: new Date().toISOString(),
      details: `Unlinked "${removed.title}". (File remains in global library)`,
    });
    this.queuePersist(campaign);
  }

  // ==========================================
  // SHARED TASK ENGINE INTEGRATION (Section 9)
  // ==========================================

  createCampaignTask(
    workspaceId: string,
    id: string,
    dto: CreateCampaignTaskDto,
  ): TaskItem {
    const campaign = this.findOne(workspaceId, id);

    // Prevent duplicate task creation with exact title in this campaign
    const existingTasks = this.getCampaignTasks(workspaceId, id);
    const existing = existingTasks.find(
      (t) => t.title.trim().toLowerCase() === dto.title.trim().toLowerCase(),
    );
    if (existing) {
      return existing; // idempotent retry prevention
    }

    const stageLabel = STAGE_LABELS[dto.stage] || dto.stage;
    const created = this.tasksService.create(
      {
        workspaceId,
        title: dto.title.trim(),
        description: `Campaign Stage: ${stageLabel} [stage:${dto.stage}]`,
        assigneeId: dto.assigneeId || campaign.ownerId,
        priority: dto.priority || campaign.priority || TaskPriority.HIGH,
        deadline: dto.deadline || campaign.targetPublishDate,
        linkedRecord: {
          id: campaign.id,
          title: campaign.title,
          type: 'campaign',
        },
      },
      dto.assigneeId || campaign.ownerId,
      'Campaign Manager',
    );

    campaign.activity.push({
      id: `act-${Date.now()}`,
      action: 'Created stage task',
      actorName: 'Campaign Manager',
      timestamp: new Date().toISOString(),
      details: `Added task "${dto.title}" in ${stageLabel}`,
    });

    this.queuePersist(campaign);
    return created;
  }

  getCampaignTasks(workspaceId: string, id: string): TaskItem[] {
    const allTasks = this.tasksService.findAll(workspaceId, '', { mine: false });
    return allTasks.filter(
      (t) => t.linkedRecord && t.linkedRecord.type === 'campaign' && t.linkedRecord.id === id,
    );
  }

  archiveCampaign(workspaceId: string, id: string): CampaignItem {
    const campaign = this.findOne(workspaceId, id);
    campaign.status = ContentStatus.CANCELLED;
    campaign.updatedAt = new Date().toISOString();

    campaign.activity.push({
      id: `act-${Date.now()}`,
      action: 'Campaign archived',
      actorName: 'Acting Profile',
      timestamp: new Date().toISOString(),
      details: 'Campaign archived and closed.',
    });

    this.queuePersist(campaign);
    return campaign;
  }

  // ==========================================
  // MILESTONE / CONTENT EVENTS (Calendar integration)
  // ==========================================

  createContentEvent(dto: CreateContentEventDto): ContentEventItem {
    const campaign = this.findOne(dto.workspaceId, dto.campaignId);
    const now = new Date().toISOString();
    const eventId = `ev-${Date.now().toString(36)}`;

    const event: ContentEventItem = {
      id: eventId,
      campaignId: campaign.id,
      campaignTitle: campaign.title,
      workspaceId: dto.workspaceId,
      title: dto.title,
      eventType: dto.eventType,
      plannedDate: dto.plannedDate,
      ownerId: dto.ownerId,
      status: ContentStatus.PLANNED,
      platform: dto.platform,
      notes: dto.notes,
      rescheduleHistory: [],
      createdAt: now,
      updatedAt: now,
    };

    campaign.contentItems.push(event);
    campaign.updatedAt = now;
    this.queuePersist(campaign);
    return event;
  }

  rescheduleContentEvent(
    workspaceId: string,
    eventId: string,
    dto: RescheduleContentEventDto,
  ): ContentEventItem {
    for (const campaign of this.campaigns) {
      if (campaign.workspaceId !== workspaceId) continue;
      const event = campaign.contentItems.find((e) => e.id === eventId);
      if (event) {
        const now = new Date().toISOString();
        const historyRecord: RescheduleEvent = {
          id: `resch-${Date.now()}`,
          oldDeadline: event.plannedDate,
          newDeadline: dto.newDate,
          reason: dto.reason,
          actorId: dto.actorId || 'system',
          actorName: 'Acting Profile',
          timestamp: now,
        };

        event.rescheduleHistory.push(historyRecord);
        event.plannedDate = dto.newDate;
        event.updatedAt = now;

        campaign.activity.push({
          id: `act-${Date.now()}`,
          action: 'Milestone rescheduled',
          actorName: 'Acting Profile',
          timestamp: now,
          details: `Rescheduled "${event.title}" to ${dto.newDate}. Reason: ${dto.reason}`,
        });
        campaign.updatedAt = now;
        this.queuePersist(campaign);

        return event;
      }
    }
    throw new NotFoundException(`Content event ${eventId} not found in workspace ${workspaceId}`);
  }

  markContentPublished(
    workspaceId: string,
    eventId: string,
    dto: MarkContentPublishedDto,
  ): ContentEventItem {
    for (const campaign of this.campaigns) {
      if (campaign.workspaceId !== workspaceId) continue;
      const event = campaign.contentItems.find((e) => e.id === eventId);
      if (event) {
        const now = new Date().toISOString();
        event.status = ContentStatus.PUBLISHED;
        event.actualDate = dto.actualPublishDate || now;
        event.publicUrl = dto.publicUrl;
        event.updatedAt = now;

        const total = campaign.contentItems.length;
        const publishedCount = campaign.contentItems.filter((e) => e.status === ContentStatus.PUBLISHED).length;
        campaign.progressPercent = total > 0 ? Math.round((publishedCount / total) * 100) : 100;
        if (publishedCount === total) {
          campaign.stage = CampaignStage.POSTING_COMPLETION;
          campaign.status = ContentStatus.PUBLISHED;
          campaign.actualPublishDate = event.actualDate;
        }

        campaign.activity.push({
          id: `act-${Date.now()}`,
          action: 'Content published',
          actorName: 'Acting Profile',
          timestamp: now,
          details: `Published "${event.title}". URL: ${dto.publicUrl}`,
        });
        campaign.updatedAt = now;
        this.queuePersist(campaign);

        return event;
      }
    }
    throw new NotFoundException(`Content event ${eventId} not found in workspace ${workspaceId}`);
  }

  getAllContentEvents(workspaceId: string): ContentEventItem[] {
    const list: ContentEventItem[] = [];
    for (const campaign of this.campaigns) {
      if (campaign.workspaceId === workspaceId) {
        list.push(...campaign.contentItems);
      }
    }
    return list;
  }

  deleteCampaign(workspaceId: string, id: string): void {
    const idx = this.campaigns.findIndex((c) => c.workspaceId === workspaceId && c.id === id);
    if (idx === -1) {
      throw new NotFoundException(`Campaign ${id} not found in workspace ${workspaceId}`);
    }
    this.campaigns.splice(idx, 1);
    this.queueDelete(id);
  }

  deleteContentEvent(workspaceId: string, eventId: string): void {
    for (const campaign of this.campaigns) {
      if (campaign.workspaceId !== workspaceId) continue;
      const idx = campaign.contentItems.findIndex((e) => e.id === eventId);
      if (idx !== -1) {
        campaign.contentItems.splice(idx, 1);
        campaign.updatedAt = new Date().toISOString();
        this.queuePersist(campaign);
        return;
      }
    }
    throw new NotFoundException(`Content event ${eventId} not found in workspace ${workspaceId}`);
  }
}
