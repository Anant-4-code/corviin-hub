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
  TaskItem,
  TaskStatus,
  TaskPriority,
  CreateTaskDto,
  UpdateTaskDto,
  RescheduleTaskDto,
  BlockTaskDto,
  CompleteTaskDto,
  TaskFilterQuery,
  AttachmentItem,
  BulkTaskActionDto,
} from '@corviin-hub/shared';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { ProfilesService } from '../profiles/profiles.service';

@Injectable()
export class TasksService implements OnModuleInit {
  private readonly logger = new Logger(TasksService.name);
  private writeChain: Promise<void> = Promise.resolve();

  constructor(
    private readonly workspacesService: WorkspacesService,
    private readonly profilesService: ProfilesService,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  private tasks: TaskItem[] = [];

  async onModuleInit(): Promise<void> {
    if (!this.prisma?.getConnectionStatus()) return;
    try {
      const rows = await this.prisma.task.findMany({
        include: {
          checklist: true,
          workSessions: true,
          rescheduleHistory: true,
          comments: true,
          attachments: true,
          activity: true,
          assignees: { include: { profile: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      this.tasks = rows.map((row) => ({
        id: row.id,
        workspaceId: row.workspaceId,
        title: row.title,
        description: row.description || undefined,
        status: row.status as TaskStatus,
        priority: row.priority as TaskPriority,
        assigneeId: row.assigneeId,
        assigneeName: row.assigneeName || 'Team Member',
        assigneeIds:
          row.assignees?.length
            ? row.assignees.map((a) => a.profileId)
            : row.assigneeIds?.length
              ? row.assigneeIds
              : row.assigneeId
                ? [row.assigneeId]
                : [],
        assigneeNames:
          row.assignees?.length
            ? row.assignees.map((a) => a.profile?.displayName || 'Team Member')
            : row.assigneeNames?.length
              ? row.assigneeNames
              : row.assigneeName
                ? [row.assigneeName]
                : [],
        creatorId: row.creatorId,
        creatorName: row.creatorName || 'Acting Profile',
        plannedStart: row.plannedStart?.toISOString(),
        deadline: row.deadline.toISOString(),
        actualStart: row.actualStart?.toISOString(),
        completedAt: row.completedAt?.toISOString(),
        completedBy: row.completedBy || undefined,
        completionNote: row.completionNote || undefined,
        blockerReason: row.blockerReason || undefined,
        expectedResolutionDate: row.expectedResolutionDate?.toISOString(),
        linkedRecord:
          row.linkedRecordId && row.linkedRecordType
            ? {
                id: row.linkedRecordId,
                title: row.linkedRecordTitle || '',
                type: row.linkedRecordType as any,
              }
            : undefined,
        checklist: (row.checklist || []).map((c) => ({
          id: c.id,
          title: c.title,
          completed: c.completed,
        })),
        workSessions: (row.workSessions || []).map((s) => ({
          id: s.id,
          startedAt: s.startedAt.toISOString(),
          endedAt: s.endedAt?.toISOString(),
          durationSeconds: s.durationSeconds ?? undefined,
          actorId: s.actorId,
          actorName: s.actorName,
        })),
        rescheduleHistory: (row.rescheduleHistory || []).map((r) => ({
          id: r.id,
          oldDeadline: r.oldDeadline.toISOString(),
          newDeadline: r.newDeadline.toISOString(),
          oldPlannedStart: r.oldPlannedStart?.toISOString(),
          newPlannedStart: r.newPlannedStart?.toISOString(),
          reason: r.reason,
          actorId: r.actorId,
          actorName: r.actorName,
          timestamp: r.timestamp.toISOString(),
        })),
        comments: (row.comments || []).map((c) => ({
          id: c.id,
          authorId: c.authorId,
          authorName: c.authorName,
          content: c.content,
          createdAt: c.createdAt.toISOString(),
        })),
        attachments: (row.attachments || []).map((a) => ({
          id: a.id,
          name: a.name,
          size: a.size,
          type: a.type as AttachmentItem['type'],
          uploadedAt: a.uploadedAt,
          uploaderName: a.uploaderName,
        })),
        activity: (row.activity || []).map((act) => ({
          id: act.id,
          action: act.action,
          actorName: act.actorName,
          timestamp: act.timestamp.toISOString(),
          details: act.details || undefined,
        })),
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }));

      this.logger.log(`Hydrated ${this.tasks.length} tasks from PostgreSQL.`);
    } catch (err: any) {
      this.logger.warn(`Failed to hydrate tasks from PostgreSQL: ${err?.message || err}`);
    }
  }

  private queuePersist(task: TaskItem): void {
    if (!this.prisma?.getConnectionStatus()) return;
    const snapshot: TaskItem = JSON.parse(JSON.stringify(task));
    this.writeChain = this.writeChain
      .then(() => this.persistTaskSnapshot(snapshot))
      .catch((err) => {
        this.logger.error(`Failed to persist task ${snapshot.id}: ${err?.message || err}`);
      });
  }

  private async persistTaskSnapshot(t: TaskItem): Promise<void> {
    if (!this.prisma?.getConnectionStatus()) return;

    await this.prisma.task.upsert({
      where: { id: t.id },
      create: {
        id: t.id,
        workspaceId: t.workspaceId,
        title: t.title,
        description: t.description ?? null,
        status: t.status,
        priority: t.priority,
        assigneeId: t.assigneeId,
        assigneeName: t.assigneeName ?? null,
        assigneeIds: t.assigneeIds ?? (t.assigneeId ? [t.assigneeId] : []),
        assigneeNames: t.assigneeNames ?? (t.assigneeName ? [t.assigneeName] : []),
        creatorId: t.creatorId,
        creatorName: t.creatorName ?? null,
        plannedStart: t.plannedStart ? new Date(t.plannedStart) : null,
        deadline: new Date(t.deadline),
        actualStart: t.actualStart ? new Date(t.actualStart) : null,
        completedAt: t.completedAt ? new Date(t.completedAt) : null,
        completedBy: t.completedBy ?? null,
        completionNote: t.completionNote ?? null,
        blockerReason: t.blockerReason ?? null,
        expectedResolutionDate: t.expectedResolutionDate
          ? new Date(t.expectedResolutionDate)
          : null,
        linkedRecordId: t.linkedRecord?.id ?? null,
        linkedRecordTitle: t.linkedRecord?.title ?? null,
        linkedRecordType: t.linkedRecord?.type ?? null,
        createdAt: new Date(t.createdAt),
      },
      update: {
        title: t.title,
        description: t.description ?? null,
        status: t.status,
        priority: t.priority,
        assigneeId: t.assigneeId,
        assigneeName: t.assigneeName ?? null,
        assigneeIds: t.assigneeIds ?? (t.assigneeId ? [t.assigneeId] : []),
        assigneeNames: t.assigneeNames ?? (t.assigneeName ? [t.assigneeName] : []),
        plannedStart: t.plannedStart ? new Date(t.plannedStart) : null,
        deadline: new Date(t.deadline),
        actualStart: t.actualStart ? new Date(t.actualStart) : null,
        completedAt: t.completedAt ? new Date(t.completedAt) : null,
        completedBy: t.completedBy ?? null,
        completionNote: t.completionNote ?? null,
        blockerReason: t.blockerReason ?? null,
        expectedResolutionDate: t.expectedResolutionDate
          ? new Date(t.expectedResolutionDate)
          : null,
        linkedRecordId: t.linkedRecord?.id ?? null,
        linkedRecordTitle: t.linkedRecord?.title ?? null,
        linkedRecordType: t.linkedRecord?.type ?? null,
      },
    });

    await this.prisma.taskAssignee.deleteMany({ where: { taskId: t.id } });
    const targetProfileIds = Array.from(
      new Set((t.assigneeIds?.length ? t.assigneeIds : t.assigneeId ? [t.assigneeId] : []).filter(Boolean)),
    );
    if (targetProfileIds.length > 0) {
      const existingProfiles = await this.prisma.profile.findMany({
        where: { id: { in: targetProfileIds } },
        select: { id: true },
      });
      if (existingProfiles.length > 0) {
        await this.prisma.taskAssignee.createMany({
          data: existingProfiles.map((p) => ({
            taskId: t.id,
            profileId: p.id,
          })),
          skipDuplicates: true,
        });
      }
    }

    await this.prisma.taskChecklistItem.deleteMany({ where: { taskId: t.id } });
    if (t.checklist?.length) {
      await this.prisma.taskChecklistItem.createMany({
        data: t.checklist.map((c) => ({
          id: c.id,
          taskId: t.id,
          title: c.title,
          completed: c.completed,
        })),
      });
    }

    await this.prisma.taskWorkSession.deleteMany({ where: { taskId: t.id } });
    if (t.workSessions?.length) {
      await this.prisma.taskWorkSession.createMany({
        data: t.workSessions.map((s) => ({
          id: s.id,
          taskId: t.id,
          startedAt: new Date(s.startedAt),
          endedAt: s.endedAt ? new Date(s.endedAt) : null,
          durationSeconds: s.durationSeconds ?? null,
          actorId: s.actorId,
          actorName: s.actorName,
        })),
      });
    }

    await this.prisma.taskRescheduleHistory.deleteMany({ where: { taskId: t.id } });
    if (t.rescheduleHistory?.length) {
      await this.prisma.taskRescheduleHistory.createMany({
        data: t.rescheduleHistory.map((r) => ({
          id: r.id,
          taskId: t.id,
          oldDeadline: new Date(r.oldDeadline),
          newDeadline: new Date(r.newDeadline),
          oldPlannedStart: r.oldPlannedStart ? new Date(r.oldPlannedStart) : null,
          newPlannedStart: r.newPlannedStart ? new Date(r.newPlannedStart) : null,
          reason: r.reason,
          actorId: r.actorId,
          actorName: r.actorName,
          timestamp: new Date(r.timestamp),
        })),
      });
    }

    await this.prisma.taskComment.deleteMany({ where: { taskId: t.id } });
    if (t.comments?.length) {
      await this.prisma.taskComment.createMany({
        data: t.comments.map((c) => ({
          id: c.id,
          taskId: t.id,
          authorId: c.authorId,
          authorName: c.authorName,
          content: c.content,
          createdAt: new Date(c.createdAt),
        })),
      });
    }

    await this.prisma.taskAttachment.deleteMany({ where: { taskId: t.id } });
    if (t.attachments?.length) {
      await this.prisma.taskAttachment.createMany({
        data: t.attachments.map((a) => ({
          id: a.id,
          taskId: t.id,
          name: a.name,
          size: a.size,
          type: a.type,
          uploadedAt: a.uploadedAt,
          uploaderName: a.uploaderName || 'Acting Profile',
        })),
      });
    }

    await this.prisma.taskActivityEvent.deleteMany({ where: { taskId: t.id } });
    if (t.activity?.length) {
      await this.prisma.taskActivityEvent.createMany({
        data: t.activity.map((act) => ({
          id: act.id,
          taskId: t.id,
          action: act.action,
          actorName: act.actorName,
          details: act.details ?? null,
          timestamp: new Date(act.timestamp),
        })),
      });
    }
  }

  private queueDelete(id: string): void {
    if (!this.prisma?.getConnectionStatus()) return;
    this.writeChain = this.writeChain
      .then(async () => {
        await this.prisma!.task.deleteMany({ where: { id } });
      })
      .catch((err) => {
        this.logger.error(`Failed to delete task ${id}: ${err?.message || err}`);
      });
  }

  findAll(workspaceId: string, profileId: string, query: TaskFilterQuery = {}): TaskItem[] {
    // Strictly isolate by workspace ID
    let items = this.tasks.filter((t) => t.workspaceId === workspaceId);

    // Filter by acting profile if personal view requested
    if (query.mine) {
      items = items.filter((t) => t.assigneeId === profileId || t.assigneeIds?.includes(profileId));
    }

    // Tab-based quick filtering
    if (query.tab) {
      const now = new Date();
      const todayStr = '2026-11-05';

      switch (query.tab) {
        case 'today':
          items = items.filter(
            (t) =>
              t.status !== TaskStatus.COMPLETED &&
              t.status !== TaskStatus.CANCELLED &&
              t.deadline.startsWith(todayStr),
          );
          break;
        case 'in_progress':
          items = items.filter((t) => t.status === TaskStatus.IN_PROGRESS);
          break;
        case 'overdue':
          items = items.filter(
            (t) =>
              t.status !== TaskStatus.COMPLETED &&
              t.status !== TaskStatus.CANCELLED &&
              t.deadline < todayStr,
          );
          break;
        case 'upcoming':
          items = items.filter(
            (t) =>
              t.status !== TaskStatus.COMPLETED &&
              t.status !== TaskStatus.CANCELLED &&
              t.deadline > todayStr,
          );
          break;
        case 'completed':
          items = items.filter((t) => t.status === TaskStatus.COMPLETED);
          break;
      }
    }

    // Status filter
    if (query.status) {
      items = items.filter((t) => t.status === query.status);
    }

    // Priority filter
    if (query.priority) {
      items = items.filter((t) => t.priority === query.priority);
    }

    // Assignee filter
    if (query.assigneeId) {
      items = items.filter((t) => t.assigneeId === query.assigneeId || t.assigneeIds?.includes(query.assigneeId!));
    }

    // Creator filter
    if (query.creatorId) {
      items = items.filter((t) => t.creatorId === query.creatorId);
    }

    // Linked record type filter
    if (query.linkedRecordType) {
      items = items.filter((t) => t.linkedRecord && t.linkedRecord.type === query.linkedRecordType);
    }

    // Search query
    if (query.search) {
      const s = query.search.toLowerCase();
      items = items.filter(
        (t) =>
          t.title.toLowerCase().includes(s) ||
          (t.description && t.description.toLowerCase().includes(s)) ||
          (t.linkedRecord && t.linkedRecord.title.toLowerCase().includes(s)),
      );
    }

    // Sort
    if (query.sort) {
      switch (query.sort) {
        case 'due_soonest':
          items.sort((a, b) => a.deadline.localeCompare(b.deadline));
          break;
        case 'priority': {
          const priorityWeights: Record<TaskPriority, number> = {
            [TaskPriority.URGENT]: 4,
            [TaskPriority.HIGH]: 3,
            [TaskPriority.MEDIUM]: 2,
            [TaskPriority.LOW]: 1,
          };
          items.sort((a, b) => priorityWeights[b.priority] - priorityWeights[a.priority]);
          break;
        }
        case 'recently_updated':
          items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          break;
        case 'planned_start':
          items.sort((a, b) => (a.plannedStart || '').localeCompare(b.plannedStart || ''));
          break;
      }
    } else {
      // Default sort: soonest deadline first
      items.sort((a, b) => a.deadline.localeCompare(b.deadline));
    }

    return items;
  }

  findById(id: string, workspaceId: string): TaskItem {
    const task = this.tasks.find((t) => t.id === id && t.workspaceId === workspaceId);
    if (!task) {
      throw new NotFoundException(`Task with ID "${id}" not found in this workspace`);
    }
    return task;
  }

  private resolveAssignees(assigneeId?: string, assigneeIds?: string[]) {
    const rawIds =
      assigneeIds && assigneeIds.length > 0
        ? assigneeIds
        : assigneeId
          ? [assigneeId]
          : [];
    const uniqueIds = Array.from(new Set(rawIds.filter(Boolean)));
    const names = uniqueIds.map((id) => {
      const p = this.profilesService.findById(id);
      return p ? p.displayName : 'Team Member';
    });
    return {
      primaryId: uniqueIds[0] || '',
      primaryName: names[0] || 'Team Member',
      assigneeIds: uniqueIds,
      assigneeNames: names,
    };
  }

  create(dto: CreateTaskDto, creatorId: string, creatorName: string): TaskItem {
    const workspace = this.workspacesService.findById(dto.workspaceId);
    if (!workspace) {
      throw new NotFoundException(`Workspace "${dto.workspaceId}" not found`);
    }

    const { primaryId, primaryName, assigneeIds, assigneeNames } = this.resolveAssignees(
      dto.assigneeId,
      dto.assigneeIds,
    );

    const now = new Date().toISOString();
    const newTask: TaskItem = {
      id: `tsk-${Math.random().toString(36).substring(2, 9)}`,
      workspaceId: dto.workspaceId,
      title: dto.title.trim(),
      description: dto.description?.trim(),
      status: TaskStatus.TODO,
      priority: dto.priority || TaskPriority.MEDIUM,
      assigneeId: primaryId,
      assigneeName: primaryName,
      assigneeIds,
      assigneeNames,
      creatorId,
      creatorName,
      plannedStart: dto.plannedStart,
      deadline: dto.deadline,
      checklist: (dto.checklist || []).map((title, i) => ({
        id: `chk-${i}-${Math.random().toString(36).substring(2, 6)}`,
        title,
        completed: false,
      })),
      linkedRecord: dto.linkedRecord,
      workSessions: [],
      rescheduleHistory: [],
      comments: [],
      attachments: [],
      activity: [
        {
          id: `act-${Math.random().toString(36).substring(2, 8)}`,
          action: 'created task',
          actorName: creatorName,
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    this.tasks.unshift(newTask);
    this.queuePersist(newTask);
    return newTask;
  }

  update(id: string, workspaceId: string, dto: UpdateTaskDto, actorName: string): TaskItem {
    const task = this.findById(id, workspaceId);
    const now = new Date().toISOString();

    if (dto.title !== undefined) task.title = dto.title.trim();
    if (dto.description !== undefined) task.description = dto.description.trim();
    if (dto.priority !== undefined) task.priority = dto.priority;
    if (dto.plannedStart !== undefined) task.plannedStart = dto.plannedStart;
    if (dto.deadline !== undefined) task.deadline = dto.deadline;

    if (dto.assigneeIds !== undefined || (dto.assigneeId && dto.assigneeId !== task.assigneeId)) {
      const resolved = this.resolveAssignees(dto.assigneeId, dto.assigneeIds);
      const prevNames = (task.assigneeNames && task.assigneeNames.length > 0 ? task.assigneeNames : [task.assigneeName]).join(', ');
      const nextNames = resolved.assigneeNames.join(', ');
      if (resolved.primaryId) {
        task.assigneeId = resolved.primaryId;
        task.assigneeName = resolved.primaryName;
        task.assigneeIds = resolved.assigneeIds;
        task.assigneeNames = resolved.assigneeNames;
        if (prevNames !== nextNames) {
          task.activity.unshift({
            id: `act-${Math.random().toString(36).substring(2, 8)}`,
            action: `reassigned task to ${nextNames}`,
            actorName,
            timestamp: now,
          });
        }
      }
    }

    task.updatedAt = now;
    this.queuePersist(task);
    return task;
  }

  startWorkSession(id: string, workspaceId: string, actorId: string, actorName: string): TaskItem {
    const task = this.findById(id, workspaceId);
    const now = new Date().toISOString();

    if (task.status === TaskStatus.COMPLETED) {
      throw new BadRequestException('Task is completed. Please resume or reopen the task first.');
    }

    // Check if there is already an active running session
    const activeSession = task.workSessions.find((s) => !s.endedAt);
    if (!activeSession) {
      task.workSessions.push({
        id: `sess-${Math.random().toString(36).substring(2, 8)}`,
        startedAt: now,
        actorId,
        actorName,
      });
    }

    if (!task.actualStart) {
      task.actualStart = now;
    }

    task.status = TaskStatus.IN_PROGRESS;
    task.updatedAt = now;
    task.activity.unshift({
      id: `act-${Math.random().toString(36).substring(2, 8)}`,
      action: 'started work session',
      actorName,
      timestamp: now,
    });

    this.queuePersist(task);
    return task;
  }

  pauseWorkSession(id: string, workspaceId: string, actorName: string): TaskItem {
    const task = this.findById(id, workspaceId);
    const now = new Date().toISOString();

    if (task.status !== TaskStatus.IN_PROGRESS) {
      throw new BadRequestException('Task is not in progress.');
    }

    // Close any active running session
    const activeSession = task.workSessions.find((s) => !s.endedAt);
    if (activeSession) {
      activeSession.endedAt = now;
      const startMs = new Date(activeSession.startedAt).getTime();
      const endMs = new Date(now).getTime();
      activeSession.durationSeconds = Math.max(0, Math.floor((endMs - startMs) / 1000));
    }

    task.status = TaskStatus.ON_HOLD;
    task.updatedAt = now;
    task.activity.unshift({
      id: `act-${Math.random().toString(36).substring(2, 8)}`,
      action: 'paused work session (set to On Hold)',
      actorName,
      timestamp: now,
    });

    this.queuePersist(task);
    return task;
  }

  resumeWorkSession(id: string, workspaceId: string, actorId: string, actorName: string): TaskItem {
    const task = this.findById(id, workspaceId);
    const now = new Date().toISOString();

    // Close any open sessions first
    task.workSessions.forEach((s) => {
      if (!s.endedAt) {
        s.endedAt = now;
        const startMs = new Date(s.startedAt).getTime();
        s.durationSeconds = Math.max(0, Math.floor((new Date(now).getTime() - startMs) / 1000));
      }
    });

    // Start a brand new immutable session interval
    task.workSessions.push({
      id: `sess-${Math.random().toString(36).substring(2, 8)}`,
      startedAt: now,
      actorId,
      actorName,
    });

    task.status = TaskStatus.IN_PROGRESS;
    task.updatedAt = now;
    task.activity.unshift({
      id: `act-${Math.random().toString(36).substring(2, 8)}`,
      action: 'resumed work session',
      actorName,
      timestamp: now,
    });

    this.queuePersist(task);
    return task;
  }

  completeTask(
    id: string,
    workspaceId: string,
    actorName: string,
    dto?: CompleteTaskDto,
  ): TaskItem {
    const task = this.findById(id, workspaceId);
    const now = new Date().toISOString();

    // Close any active work session
    const activeSession = task.workSessions.find((s) => !s.endedAt);
    if (activeSession) {
      activeSession.endedAt = now;
      const startMs = new Date(activeSession.startedAt).getTime();
      activeSession.durationSeconds = Math.max(0, Math.floor((new Date(now).getTime() - startMs) / 1000));
    }

    task.status = TaskStatus.COMPLETED;
    task.completedAt = now;
    task.completedBy = actorName;
    if (dto?.completionNote) {
      task.completionNote = dto.completionNote.trim();
    }
    task.updatedAt = now;

    task.activity.unshift({
      id: `act-${Math.random().toString(36).substring(2, 8)}`,
      action: 'completed task',
      actorName,
      timestamp: now,
      details: dto?.completionNote ? `Note: "${dto.completionNote}"` : undefined,
    });

    this.queuePersist(task);
    return task;
  }

  blockTask(id: string, workspaceId: string, actorName: string, dto: BlockTaskDto): TaskItem {
    const task = this.findById(id, workspaceId);
    const now = new Date().toISOString();

    if (!dto.blockerReason || !dto.blockerReason.trim()) {
      throw new BadRequestException('A clear blocker reason is required.');
    }

    // Close any running session
    const activeSession = task.workSessions.find((s) => !s.endedAt);
    if (activeSession) {
      activeSession.endedAt = now;
      activeSession.durationSeconds = Math.max(
        0,
        Math.floor((new Date(now).getTime() - new Date(activeSession.startedAt).getTime()) / 1000),
      );
    }

    task.status = TaskStatus.BLOCKED;
    task.blockerReason = dto.blockerReason.trim();
    task.expectedResolutionDate = dto.expectedResolutionDate;
    task.updatedAt = now;

    task.activity.unshift({
      id: `act-${Math.random().toString(36).substring(2, 8)}`,
      action: 'marked task as blocked',
      actorName,
      timestamp: now,
      details: `Blocker: ${dto.blockerReason}`,
    });

    this.queuePersist(task);
    return task;
  }

  reschedule(
    id: string,
    workspaceId: string,
    actorId: string,
    actorName: string,
    dto: RescheduleTaskDto,
  ): TaskItem {
    const task = this.findById(id, workspaceId);
    const now = new Date().toISOString();

    if (!dto.newDeadline) {
      throw new BadRequestException('New deadline is required.');
    }
    if (!dto.reason || !dto.reason.trim()) {
      throw new BadRequestException('A reason for rescheduling is required.');
    }

    const rescheduleEvent = {
      id: `resched-${Math.random().toString(36).substring(2, 8)}`,
      oldDeadline: task.deadline,
      newDeadline: dto.newDeadline,
      oldPlannedStart: task.plannedStart,
      newPlannedStart: dto.newPlannedStart,
      reason: dto.reason.trim(),
      actorId,
      actorName,
      timestamp: now,
    };

    task.rescheduleHistory.unshift(rescheduleEvent);
    task.deadline = dto.newDeadline;
    if (dto.newPlannedStart !== undefined) {
      task.plannedStart = dto.newPlannedStart;
    }
    task.updatedAt = now;

    task.activity.unshift({
      id: `act-${Math.random().toString(36).substring(2, 8)}`,
      action: `rescheduled deadline from ${rescheduleEvent.oldDeadline} to ${dto.newDeadline}`,
      actorName,
      timestamp: now,
      details: `Reason: "${dto.reason}"`,
    });

    this.queuePersist(task);
    return task;
  }

  addChecklistItem(id: string, workspaceId: string, title: string): TaskItem {
    const task = this.findById(id, workspaceId);
    task.checklist.push({
      id: `chk-${Math.random().toString(36).substring(2, 8)}`,
      title: title.trim(),
      completed: false,
    });
    task.updatedAt = new Date().toISOString();
    this.queuePersist(task);
    return task;
  }

  toggleChecklistItem(id: string, workspaceId: string, checklistId: string): TaskItem {
    const task = this.findById(id, workspaceId);
    const item = task.checklist.find((c) => c.id === checklistId);
    if (!item) {
      throw new NotFoundException(`Checklist item "${checklistId}" not found`);
    }
    item.completed = !item.completed;
    task.updatedAt = new Date().toISOString();
    this.queuePersist(task);
    return task;
  }

  addComment(
    id: string,
    workspaceId: string,
    authorId: string,
    authorName: string,
    content: string,
  ): TaskItem {
    const task = this.findById(id, workspaceId);
    const now = new Date().toISOString();
    task.comments.push({
      id: `cmt-${Math.random().toString(36).substring(2, 8)}`,
      authorId,
      authorName,
      content: content.trim(),
      createdAt: now,
    });
    task.updatedAt = now;
    task.activity.unshift({
      id: `act-${Math.random().toString(36).substring(2, 8)}`,
      action: 'posted a comment',
      actorName: authorName,
      timestamp: now,
    });
    this.queuePersist(task);
    return task;
  }

  addAttachment(id: string, workspaceId: string, attachment: AttachmentItem): TaskItem {
    const task = this.findById(id, workspaceId);
    task.attachments.push(attachment);
    task.updatedAt = new Date().toISOString();
    this.queuePersist(task);
    return task;
  }

  bulkAction(
    workspaceId: string,
    actorName: string,
    dto: BulkTaskActionDto,
  ): { updatedCount: number; tasks: TaskItem[] } {
    if (!dto.taskIds || dto.taskIds.length === 0) {
      throw new BadRequestException('At least one task ID must be provided.');
    }

    const tasksToUpdate: TaskItem[] = [];
    for (const taskId of dto.taskIds) {
      const task = this.findById(taskId, workspaceId);
      tasksToUpdate.push(task);
    }

    const now = new Date().toISOString();

    if (dto.action === 'reassign') {
      if (!dto.assigneeId && (!dto.assigneeIds || dto.assigneeIds.length === 0)) {
        throw new BadRequestException('Target assigneeId or assigneeIds is required for reassign action.');
      }
      const resolved = this.resolveAssignees(dto.assigneeId, dto.assigneeIds);
      const targetNames = resolved.assigneeNames.join(', ');

      for (const task of tasksToUpdate) {
        const oldAssignee = (task.assigneeNames?.length ? task.assigneeNames : [task.assigneeName]).join(', ');
        task.assigneeId = resolved.primaryId;
        task.assigneeName = resolved.primaryName;
        task.assigneeIds = resolved.assigneeIds;
        task.assigneeNames = resolved.assigneeNames;
        task.updatedAt = now;
        task.activity.unshift({
          id: `act-${Math.random().toString(36).substring(2, 8)}`,
          action: `reassigned task from ${oldAssignee} to ${targetNames}`,
          actorName,
          timestamp: now,
        });
      }
    } else if (dto.action === 'set_priority') {
      if (!dto.priority) {
        throw new BadRequestException('Target priority is required for set_priority action.');
      }
      for (const task of tasksToUpdate) {
        const oldPriority = task.priority;
        task.priority = dto.priority;
        task.updatedAt = now;
        task.activity.unshift({
          id: `act-${Math.random().toString(36).substring(2, 8)}`,
          action: `changed priority from ${oldPriority} to ${dto.priority}`,
          actorName,
          timestamp: now,
        });
      }
    } else if (dto.action === 'complete') {
      for (const task of tasksToUpdate) {
        // Stop active session if any
        const activeSession = task.workSessions.find((s) => !s.endedAt);
        if (activeSession) {
          activeSession.endedAt = now;
          const start = new Date(activeSession.startedAt).getTime();
          const end = new Date(now).getTime();
          activeSession.durationSeconds = Math.max(0, Math.round((end - start) / 1000));
        }
        task.status = TaskStatus.COMPLETED;
        task.completedAt = now;
        task.completedBy = actorName;
        if (dto.completionNote) {
          task.completionNote = dto.completionNote;
        }
        task.updatedAt = now;
        task.activity.unshift({
          id: `act-${Math.random().toString(36).substring(2, 8)}`,
          action: 'completed task via bulk action',
          actorName,
          timestamp: now,
        });
      }
    } else {
      throw new BadRequestException(`Unsupported bulk action: ${dto.action}`);
    }

    for (const t of tasksToUpdate) {
      this.queuePersist(t);
    }

    return {
      updatedCount: tasksToUpdate.length,
      tasks: tasksToUpdate,
    };
  }

  delete(id: string, workspaceId: string): void {
    const index = this.tasks.findIndex((t) => t.id === id && t.workspaceId === workspaceId);
    if (index === -1) {
      throw new NotFoundException(`Task with ID "${id}" not found in this workspace`);
    }
    this.tasks.splice(index, 1);
    this.queueDelete(id);
  }
}
