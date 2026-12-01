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
  GoalItem,
  PlanItem,
  MilestoneItem,
  CreateGoalDto,
  UpdateGoalDto,
  CreatePlanDto,
  UpdatePlanDto,
  CreateMilestoneDto,
  UpdateMilestoneDto,
  PlansGoalsOverviewResponse,
  GoalStatus,
  PlanStatus,
  MilestoneStatus,
  ProgressMode,
  TaskPriority,
} from '@corviin-hub/shared';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { ProfilesService } from '../profiles/profiles.service';

@Injectable()
export class PlansGoalsService implements OnModuleInit {
  private readonly logger = new Logger(PlansGoalsService.name);
  private writeChain: Promise<void> = Promise.resolve();

  constructor(
    private readonly workspacesService: WorkspacesService,
    private readonly profilesService: ProfilesService,
    @Optional() private readonly prisma?: PrismaService,
  ) { }

  private goals: GoalItem[] = [];
  private plans: PlanItem[] = [];

  async onModuleInit(): Promise<void> {
    if (!this.prisma?.getConnectionStatus()) return;
    try {
      const [goalRows, planRows] = await Promise.all([
        this.prisma.goal.findMany({ orderBy: { createdAt: 'desc' } }),
        this.prisma.plan.findMany({
          include: { milestones: { orderBy: { orderIndex: 'asc' } } },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      this.goals = goalRows.map((g) => ({
        id: g.id,
        workspaceId: g.workspaceId,
        title: g.title,
        expectedOutcome: g.expectedOutcome,
        ownerId: g.ownerId,
        ownerName: g.ownerName,
        targetDate: g.targetDate.toISOString(),
        startDate: g.startDate?.toISOString(),
        priority: g.priority as TaskPriority,
        status: g.status as GoalStatus,
        progressMode: g.progressMode as ProgressMode,
        progressPercent: g.progressPercent,
        isAtRisk: g.isAtRisk,
        riskReason: g.riskReason || undefined,
        metric:
          g.metricName != null && g.metricTargetValue != null
            ? {
                name: g.metricName,
                targetValue: g.metricTargetValue,
                currentValue: g.metricCurrentValue ?? 0,
                unit: g.metricUnit || undefined,
              }
            : undefined,
        participantIds: g.participantIds || [],
        linkedPlanIds: g.linkedPlanIds || [],
        linkedCampaignIds: g.linkedCampaignIds || [],
        activity: Array.isArray(g.activity) ? (g.activity as GoalItem['activity']) : [],
        createdAt: g.createdAt.toISOString(),
        updatedAt: g.updatedAt.toISOString(),
      }));

      this.plans = planRows.map((p) => ({
        id: p.id,
        workspaceId: p.workspaceId,
        goalId: p.goalId || undefined,
        goalTitle: p.goalTitle || undefined,
        title: p.title,
        strategySummary: p.strategySummary,
        ownerId: p.ownerId,
        ownerName: p.ownerName,
        startDate: p.startDate.toISOString(),
        targetDate: p.targetDate.toISOString(),
        priority: p.priority as TaskPriority,
        status: p.status as PlanStatus,
        progressMode: p.progressMode as ProgressMode,
        progressPercent: p.progressPercent,
        isAtRisk: p.isAtRisk,
        riskReason: p.riskReason || undefined,
        milestones: (p.milestones || []).map((m) => ({
          id: m.id,
          planId: m.planId,
          title: m.title,
          description: m.description || undefined,
          ownerId: m.ownerId || undefined,
          ownerName: m.ownerName || undefined,
          dueDate: m.dueDate.toISOString(),
          status: m.status as MilestoneStatus,
          completedAt: m.completedAt?.toISOString(),
          orderIndex: m.orderIndex,
        })),
        participantIds: p.participantIds || [],
        resources: p.resources || [],
        risks: p.risks || [],
        linkedCampaignIds: p.linkedCampaignIds || [],
        activity: Array.isArray(p.activity) ? (p.activity as PlanItem['activity']) : [],
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      }));

      this.logger.log(`Hydrated ${this.goals.length} goals and ${this.plans.length} plans from PostgreSQL.`);
    } catch (err: any) {
      this.logger.warn(`Failed to hydrate plans/goals from PostgreSQL: ${err?.message || err}`);
    }
  }

  private enqueueGoalWrite(goal: GoalItem): void {
    const snapshot: GoalItem = JSON.parse(JSON.stringify(goal));
    this.writeChain = this.writeChain
      .then(() => this.persistGoalSnapshot(snapshot))
      .catch((err) => {
        this.logger.error(`Failed to persist goal ${snapshot.id}: ${err?.message || err}`);
      });
  }

  private enqueueGoalDelete(id: string): void {
    this.writeChain = this.writeChain
      .then(async () => {
        if (!this.prisma?.getConnectionStatus()) return;
        await this.prisma.goal.deleteMany({ where: { id } });
      })
      .catch((err) => {
        this.logger.error(`Failed to delete goal ${id}: ${err?.message || err}`);
      });
  }

  private enqueuePlanWrite(plan: PlanItem): void {
    const snapshot: PlanItem = JSON.parse(JSON.stringify(plan));
    this.writeChain = this.writeChain
      .then(() => this.persistPlanSnapshot(snapshot))
      .catch((err) => {
        this.logger.error(`Failed to persist plan ${snapshot.id}: ${err?.message || err}`);
      });
  }

  private enqueuePlanDelete(id: string): void {
    this.writeChain = this.writeChain
      .then(async () => {
        if (!this.prisma?.getConnectionStatus()) return;
        await this.prisma.plan.deleteMany({ where: { id } });
      })
      .catch((err) => {
        this.logger.error(`Failed to delete plan ${id}: ${err?.message || err}`);
      });
  }

  private async persistGoalSnapshot(g: GoalItem): Promise<void> {
    if (!this.prisma?.getConnectionStatus()) return;
    await this.prisma.goal.upsert({
      where: { id: g.id },
      create: {
        id: g.id,
        workspaceId: g.workspaceId,
        title: g.title,
        expectedOutcome: g.expectedOutcome,
        ownerId: g.ownerId,
        ownerName: g.ownerName,
        targetDate: new Date(g.targetDate),
        startDate: g.startDate ? new Date(g.startDate) : null,
        priority: g.priority,
        status: g.status,
        progressMode: g.progressMode,
        progressPercent: g.progressPercent,
        isAtRisk: Boolean(g.isAtRisk),
        riskReason: g.riskReason || null,
        metricName: g.metric?.name || null,
        metricTargetValue: g.metric?.targetValue ?? null,
        metricCurrentValue: g.metric?.currentValue ?? null,
        metricUnit: g.metric?.unit || null,
        participantIds: g.participantIds || [],
        linkedPlanIds: g.linkedPlanIds || [],
        linkedCampaignIds: g.linkedCampaignIds || [],
        activity: (g.activity || []) as any,
      },
      update: {
        title: g.title,
        expectedOutcome: g.expectedOutcome,
        ownerId: g.ownerId,
        ownerName: g.ownerName,
        targetDate: new Date(g.targetDate),
        startDate: g.startDate ? new Date(g.startDate) : null,
        priority: g.priority,
        status: g.status,
        progressMode: g.progressMode,
        progressPercent: g.progressPercent,
        isAtRisk: Boolean(g.isAtRisk),
        riskReason: g.riskReason || null,
        metricName: g.metric?.name || null,
        metricTargetValue: g.metric?.targetValue ?? null,
        metricCurrentValue: g.metric?.currentValue ?? null,
        metricUnit: g.metric?.unit || null,
        participantIds: g.participantIds || [],
        linkedPlanIds: g.linkedPlanIds || [],
        linkedCampaignIds: g.linkedCampaignIds || [],
        activity: (g.activity || []) as any,
      },
    });
  }

  private async persistPlanSnapshot(p: PlanItem): Promise<void> {
    if (!this.prisma?.getConnectionStatus()) return;
    await this.prisma.plan.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        workspaceId: p.workspaceId,
        goalId: p.goalId || null,
        goalTitle: p.goalTitle || null,
        title: p.title,
        strategySummary: p.strategySummary,
        ownerId: p.ownerId,
        ownerName: p.ownerName,
        startDate: new Date(p.startDate),
        targetDate: new Date(p.targetDate),
        priority: p.priority,
        status: p.status,
        progressMode: p.progressMode,
        progressPercent: p.progressPercent,
        isAtRisk: Boolean(p.isAtRisk),
        riskReason: p.riskReason || null,
        participantIds: p.participantIds || [],
        resources: p.resources || [],
        risks: p.risks || [],
        linkedCampaignIds: p.linkedCampaignIds || [],
        activity: (p.activity || []) as any,
      },
      update: {
        goalId: p.goalId || null,
        goalTitle: p.goalTitle || null,
        title: p.title,
        strategySummary: p.strategySummary,
        ownerId: p.ownerId,
        ownerName: p.ownerName,
        startDate: new Date(p.startDate),
        targetDate: new Date(p.targetDate),
        priority: p.priority,
        status: p.status,
        progressMode: p.progressMode,
        progressPercent: p.progressPercent,
        isAtRisk: Boolean(p.isAtRisk),
        riskReason: p.riskReason || null,
        participantIds: p.participantIds || [],
        resources: p.resources || [],
        risks: p.risks || [],
        linkedCampaignIds: p.linkedCampaignIds || [],
        activity: (p.activity || []) as any,
      },
    });

    await this.prisma.planMilestone.deleteMany({ where: { planId: p.id } });
    if (p.milestones && p.milestones.length > 0) {
      await this.prisma.planMilestone.createMany({
        data: p.milestones.map((m, idx) => ({
          id: m.id,
          planId: p.id,
          title: m.title,
          description: m.description || null,
          ownerId: m.ownerId || null,
          ownerName: m.ownerName || null,
          dueDate: new Date(m.dueDate),
          status: m.status,
          completedAt: m.completedAt ? new Date(m.completedAt) : null,
          orderIndex: m.orderIndex ?? idx,
        })),
      });
    }
  }

  getOverview(workspaceId: string): PlansGoalsOverviewResponse {
    const goals = this.findGoals(workspaceId);
    const plans = this.findPlans(workspaceId);

    const activeGoalsCount = goals.filter(
      (g) => g.status === GoalStatus.IN_PROGRESS || g.status === GoalStatus.AT_RISK,
    ).length;

    const activePlansCount = plans.filter((p) => p.status === PlanStatus.ACTIVE).length;

    const atRiskCount =
      goals.filter((g) => g.status === GoalStatus.AT_RISK || g.isAtRisk).length +
      plans.filter((p) => p.isAtRisk).length;

    const now = new Date().toISOString();
    let milestonesDueSoonCount = 0;
    for (const plan of plans) {
      for (const m of plan.milestones) {
        if (m.status !== MilestoneStatus.COMPLETED && m.dueDate >= now) {
          milestonesDueSoonCount++;
        }
      }
    }

    return {
      summary: {
        activeGoalsCount,
        activePlansCount,
        atRiskCount,
        milestonesDueSoonCount,
      },
      goals,
      plans,
    };
  }

  findGoals(workspaceId: string, query?: { ownerId?: string; status?: GoalStatus; search?: string }): GoalItem[] {
    let items = this.goals.filter((g) => g.workspaceId === workspaceId);

    if (query?.ownerId && query.ownerId !== 'ALL') {
      items = items.filter((g) => g.ownerId === query.ownerId);
    }
    if (query?.status) {
      items = items.filter((g) => g.status === query.status);
    }
    if (query?.search) {
      const s = query.search.toLowerCase();
      items = items.filter(
        (g) =>
          g.title.toLowerCase().includes(s) ||
          g.expectedOutcome.toLowerCase().includes(s) ||
          g.ownerName.toLowerCase().includes(s),
      );
    }

    return items;
  }

  findGoalById(id: string, workspaceId: string): GoalItem {
    const goal = this.goals.find((g) => g.id === id && g.workspaceId === workspaceId);
    if (!goal) {
      throw new NotFoundException(`Goal with ID "${id}" not found in this workspace`);
    }
    return goal;
  }

  createGoal(dto: CreateGoalDto, actorName: string): GoalItem {
    const workspace = this.workspacesService.findById(dto.workspaceId);
    if (!workspace) {
      throw new NotFoundException(`Workspace "${dto.workspaceId}" not found`);
    }

    const owner = this.profilesService.findById(dto.ownerId);
    const ownerName = owner ? owner.displayName : 'Team Member';

    const now = new Date().toISOString();
    const newGoal: GoalItem = {
      id: `gl-${Math.random().toString(36).substring(2, 8)}`,
      workspaceId: dto.workspaceId,
      title: dto.title.trim(),
      expectedOutcome: dto.expectedOutcome.trim(),
      ownerId: dto.ownerId,
      ownerName,
      targetDate: dto.targetDate,
      startDate: dto.startDate || now,
      priority: dto.priority || TaskPriority.MEDIUM,
      status: GoalStatus.NOT_STARTED,
      progressMode: dto.progressMode || ProgressMode.MANUAL,
      progressPercent: 0,
      metric: dto.metric,
      participantIds: dto.participantIds || [],
      linkedPlanIds: [],
      activity: [
        {
          id: `act-${Math.random().toString(36).substring(2, 8)}`,
          action: 'created goal',
          actorName,
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    this.goals.unshift(newGoal);
    this.enqueueGoalWrite(newGoal);
    return newGoal;
  }

  updateGoal(id: string, workspaceId: string, dto: UpdateGoalDto, actorName: string): GoalItem {
    const goal = this.findGoalById(id, workspaceId);
    const now = new Date().toISOString();

    if (dto.title) goal.title = dto.title.trim();
    if (dto.expectedOutcome) goal.expectedOutcome = dto.expectedOutcome.trim();
    if (dto.targetDate) goal.targetDate = dto.targetDate;
    if (dto.startDate) goal.startDate = dto.startDate;
    if (dto.priority) goal.priority = dto.priority;
    if (dto.status) goal.status = dto.status;
    if (dto.progressMode) goal.progressMode = dto.progressMode;
    if (dto.participantIds !== undefined) goal.participantIds = dto.participantIds;
    if (dto.progressPercent !== undefined) goal.progressPercent = Math.min(100, Math.max(0, dto.progressPercent));
    if (dto.metric) {
      goal.metric = {
        ...goal.metric,
        ...dto.metric,
      };
      // If metric has targetValue > 0, auto-sync progress percent
      if (goal.metric.targetValue > 0) {
        goal.progressPercent = Math.min(
          100,
          Math.round((goal.metric.currentValue / goal.metric.targetValue) * 100),
        );
      }
    }
    if (dto.isAtRisk === false) {
      goal.isAtRisk = false;
      goal.riskReason = undefined;
      if (goal.status === GoalStatus.AT_RISK && !dto.status) {
        goal.status = GoalStatus.IN_PROGRESS;
      }
    } else if (dto.riskReason) {
      goal.riskReason = dto.riskReason;
      goal.isAtRisk = true;
      goal.status = GoalStatus.AT_RISK;
    }
    if (dto.ownerId && dto.ownerId !== goal.ownerId) {
      const owner = this.profilesService.findById(dto.ownerId);
      if (owner) {
        goal.ownerId = owner.id;
        goal.ownerName = owner.displayName;
      }
    }

    goal.updatedAt = now;
    goal.activity.unshift({
      id: `act-${Math.random().toString(36).substring(2, 8)}`,
      action: 'updated goal',
      actorName,
      timestamp: now,
    });

    this.enqueueGoalWrite(goal);
    return goal;
  }

  findPlans(workspaceId: string, query?: { ownerId?: string; status?: PlanStatus; goalId?: string; search?: string }): PlanItem[] {
    let items = this.plans.filter((p) => p.workspaceId === workspaceId);

    if (query?.ownerId && query.ownerId !== 'ALL') {
      items = items.filter((p) => p.ownerId === query.ownerId);
    }
    if (query?.status) {
      items = items.filter((p) => p.status === query.status);
    }
    if (query?.goalId) {
      items = items.filter((p) => p.goalId === query.goalId);
    }
    if (query?.search) {
      const s = query.search.toLowerCase();
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(s) ||
          p.strategySummary.toLowerCase().includes(s) ||
          p.ownerName.toLowerCase().includes(s),
      );
    }

    return items;
  }

  findPlanById(id: string, workspaceId: string): PlanItem {
    const plan = this.plans.find((p) => p.id === id && p.workspaceId === workspaceId);
    if (!plan) {
      throw new NotFoundException(`Plan with ID "${id}" not found in this workspace`);
    }
    return plan;
  }

  createPlan(dto: CreatePlanDto, actorName: string): PlanItem {
    const workspace = this.workspacesService.findById(dto.workspaceId);
    if (!workspace) {
      throw new NotFoundException(`Workspace "${dto.workspaceId}" not found`);
    }

    const owner = this.profilesService.findById(dto.ownerId);
    const ownerName = owner ? owner.displayName : 'Team Member';

    let goalTitle: string | undefined;
    if (dto.goalId) {
      const goal = this.goals.find((g) => g.id === dto.goalId);
      if (goal) {
        goalTitle = goal.title;
        if (!goal.linkedPlanIds) goal.linkedPlanIds = [];
      }
    }

    const now = new Date().toISOString();
    const newPlanId = `pln-${Math.random().toString(36).substring(2, 8)}`;

    const initialMilestones: MilestoneItem[] = (dto.milestones || []).map((m, idx) => ({
      id: `mls-${Math.random().toString(36).substring(2, 8)}`,
      planId: newPlanId,
      title: m.title.trim(),
      description: m.description?.trim(),
      dueDate: m.dueDate,
      status: MilestoneStatus.PENDING,
      orderIndex: idx,
    }));

    const newPlan: PlanItem = {
      id: newPlanId,
      workspaceId: dto.workspaceId,
      goalId: dto.goalId,
      goalTitle,
      title: dto.title.trim(),
      strategySummary: dto.strategySummary.trim(),
      ownerId: dto.ownerId,
      ownerName,
      startDate: dto.startDate,
      targetDate: dto.targetDate,
      priority: dto.priority || TaskPriority.MEDIUM,
      status: PlanStatus.ACTIVE,
      progressMode: ProgressMode.MILESTONE_DERIVED,
      progressPercent: 0,
      milestones: initialMilestones,
      participantIds: dto.participantIds || [],
      resources: dto.resources || [],
      risks: dto.risks || [],
      activity: [
        {
          id: `act-${Math.random().toString(36).substring(2, 8)}`,
          action: 'created plan',
          actorName,
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    if (dto.goalId) {
      const goal = this.goals.find((g) => g.id === dto.goalId);
      if (goal && !goal.linkedPlanIds?.includes(newPlanId)) {
        goal.linkedPlanIds = [...(goal.linkedPlanIds || []), newPlanId];
        this.enqueueGoalWrite(goal);
      }
    }

    this.plans.unshift(newPlan);
    this.enqueuePlanWrite(newPlan);
    return newPlan;
  }

  updatePlan(id: string, workspaceId: string, dto: UpdatePlanDto, actorName: string): PlanItem {
    const plan = this.findPlanById(id, workspaceId);
    const now = new Date().toISOString();

    if (dto.title) plan.title = dto.title.trim();
    if (dto.strategySummary) plan.strategySummary = dto.strategySummary.trim();
    if (dto.startDate) plan.startDate = dto.startDate;
    if (dto.targetDate) plan.targetDate = dto.targetDate;
    if (dto.priority) plan.priority = dto.priority;
    if (dto.status) plan.status = dto.status;
    if (dto.progressMode) plan.progressMode = dto.progressMode;
    if (dto.participantIds !== undefined) plan.participantIds = dto.participantIds;
    if (dto.progressPercent !== undefined) plan.progressPercent = Math.min(100, Math.max(0, dto.progressPercent));
    if (dto.resources) plan.resources = dto.resources;
    if (dto.risks) plan.risks = dto.risks;
    if (dto.isAtRisk === false) {
      plan.isAtRisk = false;
      plan.riskReason = undefined;
    } else if (dto.riskReason) {
      plan.riskReason = dto.riskReason;
      plan.isAtRisk = true;
    }
    if (dto.goalId !== undefined && dto.goalId !== plan.goalId) {
      if (plan.goalId) {
        const oldGoal = this.goals.find((g) => g.id === plan.goalId);
        if (oldGoal && oldGoal.linkedPlanIds) {
          oldGoal.linkedPlanIds = oldGoal.linkedPlanIds.filter((pid) => pid !== plan.id);
          this.enqueueGoalWrite(oldGoal);
        }
      }
      if (dto.goalId) {
        const newGoal = this.goals.find((g) => g.id === dto.goalId);
        plan.goalId = dto.goalId;
        plan.goalTitle = newGoal?.title;
        if (newGoal) {
          if (!newGoal.linkedPlanIds?.includes(plan.id)) {
            newGoal.linkedPlanIds = [...(newGoal.linkedPlanIds || []), plan.id];
          }
          this.enqueueGoalWrite(newGoal);
        }
      } else {
        plan.goalId = undefined;
        plan.goalTitle = undefined;
      }
    }
    if (dto.ownerId && dto.ownerId !== plan.ownerId) {
      const owner = this.profilesService.findById(dto.ownerId);
      if (owner) {
        plan.ownerId = owner.id;
        plan.ownerName = owner.displayName;
      }
    }

    plan.updatedAt = now;
    plan.activity.unshift({
      id: `act-${Math.random().toString(36).substring(2, 8)}`,
      action: 'updated plan',
      actorName,
      timestamp: now,
    });

    this.enqueuePlanWrite(plan);
    return plan;
  }

  addMilestone(planId: string, workspaceId: string, dto: CreateMilestoneDto, actorName: string): MilestoneItem {
    const plan = this.findPlanById(planId, workspaceId);
    const now = new Date().toISOString();

    const newMilestone: MilestoneItem = {
      id: `mls-${Math.random().toString(36).substring(2, 8)}`,
      planId,
      title: dto.title.trim(),
      description: dto.description?.trim(),
      dueDate: dto.dueDate,
      status: MilestoneStatus.PENDING,
      orderIndex: plan.milestones.length,
    };

    plan.milestones.push(newMilestone);
    this.recalculatePlanProgress(plan);
    plan.updatedAt = now;
    plan.activity.unshift({
      id: `act-${Math.random().toString(36).substring(2, 8)}`,
      action: `added milestone "${dto.title}"`,
      actorName,
      timestamp: now,
    });

    this.enqueuePlanWrite(plan);
    return newMilestone;
  }

  updateMilestone(
    planId: string,
    milestoneId: string,
    workspaceId: string,
    dto: UpdateMilestoneDto,
    actorName: string,
  ): MilestoneItem {
    const plan = this.findPlanById(planId, workspaceId);
    const milestone = plan.milestones.find((m) => m.id === milestoneId);
    if (!milestone) {
      throw new NotFoundException(`Milestone "${milestoneId}" not found in this plan`);
    }

    const now = new Date().toISOString();
    if (dto.title) milestone.title = dto.title.trim();
    if (dto.description !== undefined) milestone.description = dto.description.trim();
    if (dto.dueDate) milestone.dueDate = dto.dueDate;
    if (dto.status) {
      milestone.status = dto.status;
      if (dto.status === MilestoneStatus.COMPLETED) {
        milestone.completedAt = dto.completedAt || now;
      } else {
        milestone.completedAt = undefined;
      }
    }

    this.recalculatePlanProgress(plan);
    plan.updatedAt = now;
    plan.activity.unshift({
      id: `act-${Math.random().toString(36).substring(2, 8)}`,
      action: `updated milestone "${milestone.title}" (Status: ${milestone.status})`,
      actorName,
      timestamp: now,
    });

    this.enqueuePlanWrite(plan);
    return milestone;
  }

  deleteGoal(id: string, workspaceId: string): void {
    const idx = this.goals.findIndex((g) => g.id === id && g.workspaceId === workspaceId);
    if (idx === -1) {
      throw new NotFoundException(`Goal "${id}" not found in this workspace`);
    }
    this.goals.splice(idx, 1);
    this.enqueueGoalDelete(id);
    // Unlink from any plans referencing this goal
    this.plans.forEach((p) => {
      if (p.workspaceId === workspaceId && p.goalId === id) {
        p.goalId = undefined;
        p.goalTitle = undefined;
        this.enqueuePlanWrite(p);
      }
    });
  }

  deletePlan(id: string, workspaceId: string): void {
    const idx = this.plans.findIndex((p) => p.id === id && p.workspaceId === workspaceId);
    if (idx === -1) {
      throw new NotFoundException(`Plan "${id}" not found in this workspace`);
    }
    this.plans.splice(idx, 1);
    this.enqueuePlanDelete(id);
    // Unlink from any goals referencing this plan
    this.goals.forEach((g) => {
      if (g.workspaceId === workspaceId && g.linkedPlanIds) {
        g.linkedPlanIds = g.linkedPlanIds.filter((pid) => pid !== id);
        this.enqueueGoalWrite(g);
      }
    });
  }

  deleteMilestone(planId: string, milestoneId: string, workspaceId: string, actorName: string): PlanItem {
    const plan = this.plans.find((p) => p.id === planId && p.workspaceId === workspaceId);
    if (!plan) {
      throw new NotFoundException(`Plan "${planId}" not found in this workspace`);
    }
    const idx = plan.milestones.findIndex((m) => m.id === milestoneId);
    if (idx === -1) {
      throw new NotFoundException(`Milestone "${milestoneId}" not found in this plan`);
    }
    const [removed] = plan.milestones.splice(idx, 1);
    this.recalculatePlanProgress(plan);
    const now = new Date().toISOString();
    plan.updatedAt = now;
    plan.activity.unshift({
      id: `act-${Math.random().toString(36).substring(2, 8)}`,
      action: `deleted milestone "${removed.title}"`,
      actorName,
      timestamp: now,
    });
    this.enqueuePlanWrite(plan);
    return plan;
  }

  private recalculatePlanProgress(plan: PlanItem) {
    if (plan.progressMode === ProgressMode.MILESTONE_DERIVED) {
      if (plan.milestones.length === 0) {
        plan.progressPercent = 0;
      } else {
        const completed = plan.milestones.filter((m) => m.status === MilestoneStatus.COMPLETED).length;
        plan.progressPercent = Math.round((completed / plan.milestones.length) * 100);
      }
    }
  }
}

