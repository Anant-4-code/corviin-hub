import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import {
  MeetingItem,
  MeetingActionItem,
  CreateMeetingDto,
  UpdateMeetingDto,
  RescheduleMeetingDto,
  ConvertActionItemToTaskDto,
  SiteVisitItem,
  CreateSiteVisitDto,
  UpdateSiteVisitDto,
  RescheduleSiteVisitDto,
  MeetingCategory,
  MeetingStatus,
  TaskPriority,
  RescheduleEvent,
} from '@corviin-hub/shared';
import { TasksService } from '../tasks/tasks.service';

@Injectable()
export class MeetingsService {
  constructor(private readonly tasksService: TasksService) {}

  private meetings: MeetingItem[] = [];
  private siteVisits: SiteVisitItem[] = [];

  // ==========================================
  // MEETINGS CRUD
  // ==========================================

  findAllMeetings(
    workspaceId: string,
    filter?: { category?: string; status?: string; memberId?: string; date?: string },
  ): MeetingItem[] {
    let result = this.meetings.filter((m) => m.workspaceId === workspaceId);
    if (filter?.category) result = result.filter((m) => m.category === filter.category);
    if (filter?.status) result = result.filter((m) => m.status === filter.status);
    if (filter?.date) result = result.filter((m) => m.date === filter.date);
    if (filter?.memberId) {
      const targetMemberId = filter.memberId;
      result = result.filter(
        (m) => m.organiserId === targetMemberId || m.participantIds.includes(targetMemberId),
      );
    }
    return result;
  }

  findMeetingById(workspaceId: string, id: string): MeetingItem {
    const meeting = this.meetings.find((m) => m.workspaceId === workspaceId && m.id === id);
    if (!meeting) {
      throw new NotFoundException(`Meeting ${id} not found in workspace ${workspaceId}`);
    }
    return meeting;
  }

  createMeeting(dto: CreateMeetingDto): MeetingItem {
    if (new Date(dto.endTime) <= new Date(dto.startTime)) {
      throw new BadRequestException('Meeting end time must be after start time.');
    }

    const now = new Date().toISOString();
    const newId = `mtg-${Date.now().toString(36)}`;

    const meeting: MeetingItem = {
      id: newId,
      workspaceId: dto.workspaceId,
      title: dto.title,
      category: dto.category,
      status: MeetingStatus.SCHEDULED,
      date: dto.date,
      startTime: dto.startTime,
      endTime: dto.endTime,
      organiserId: dto.organiserId,
      participantIds: dto.participantIds || [dto.organiserId],
      externalParticipants: dto.externalParticipants,
      location: dto.location,
      meetingUrl: dto.meetingUrl,
      phoneNumber: dto.phoneNumber,
      agenda: dto.agenda,
      agendaTopics: dto.agendaTopics || [],
      preparation: dto.preparation || {},
      detailedNotes: dto.detailedNotes || {},
      formalDecisions: dto.formalDecisions || [],
      actionItems: dto.actionItems || [],
      attachments: dto.attachments || [],
      outcome: dto.outcome || {},
      linkedRecord: dto.linkedRecord,
      rescheduleHistory: [],
      activity: [
        {
          id: `act-${Date.now()}`,
          action: 'Meeting scheduled',
          actorName: 'Acting Profile',
          timestamp: now,
          details: `Scheduled ${dto.title}`,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    this.meetings.unshift(meeting);
    return meeting;
  }

  updateMeeting(workspaceId: string, id: string, dto: UpdateMeetingDto): MeetingItem {
    const meeting = this.findMeetingById(workspaceId, id);
    if (dto.startTime && dto.endTime && new Date(dto.endTime) <= new Date(dto.startTime)) {
      throw new BadRequestException('Meeting end time must be after start time.');
    }

    const oldStatus = meeting.status;
    Object.assign(meeting, dto);
    const now = new Date().toISOString();
    meeting.updatedAt = now;

    if (dto.status && dto.status !== oldStatus) {
      meeting.activity.push({
        id: `act-${Date.now()}`,
        action: 'Meeting status updated',
        actorName: 'Acting Profile',
        timestamp: now,
        details: `Status updated from ${oldStatus} to ${dto.status}`,
      });
    }

    return meeting;
  }

  rescheduleMeeting(
    workspaceId: string,
    id: string,
    dto: RescheduleMeetingDto,
  ): MeetingItem {
    const meeting = this.findMeetingById(workspaceId, id);
    if (new Date(dto.newEndTime) <= new Date(dto.newStartTime)) {
      throw new BadRequestException('New end time must be after new start time.');
    }

    const now = new Date().toISOString();
    const historyItem: RescheduleEvent = {
      id: `resch-${Date.now()}`,
      oldPlannedStart: meeting.startTime,
      oldDeadline: meeting.endTime,
      newPlannedStart: dto.newStartTime,
      newDeadline: dto.newEndTime,
      reason: dto.reason,
      actorId: dto.actorId || 'acting-profile',
      actorName: 'Acting Profile',
      timestamp: now,
    };

    meeting.rescheduleHistory.push(historyItem);
    meeting.startTime = dto.newStartTime;
    meeting.endTime = dto.newEndTime;
    meeting.date = dto.newStartTime.slice(0, 10);
    meeting.status = MeetingStatus.RESCHEDULED;
    meeting.updatedAt = now;

    meeting.activity.push({
      id: `act-${Date.now()}`,
      action: 'Meeting rescheduled',
      actorName: 'Acting Profile',
      timestamp: now,
      details: `Shifted to ${dto.newStartTime}. Reason: ${dto.reason}`,
    });

    return meeting;
  }

  convertActionItemToTask(
    workspaceId: string,
    meetingId: string,
    dto: ConvertActionItemToTaskDto,
  ) {
    const meeting = this.findMeetingById(workspaceId, meetingId);
    if (!meeting.actionItems) {
      throw new NotFoundException(`No action items found in meeting ${meetingId}`);
    }

    const item = meeting.actionItems.find((a) => a.id === dto.actionItemId);
    if (!item) {
      throw new NotFoundException(`Action item ${dto.actionItemId} not found in meeting`);
    }

    // Prevent duplicate task creation on repeated clicks
    if (item.status === 'CONVERTED' && item.convertedTaskId) {
      const existingTask = this.tasksService.findById(item.convertedTaskId, workspaceId);
      return {
        actionItem: item,
        task: existingTask,
        alreadyConverted: true,
      };
    }

    // Call shared TasksService to create real actionable task
    const createdTask = this.tasksService.create(
      {
        workspaceId,
        title: dto.taskTitle || item.description,
        assigneeId: dto.assigneeId || item.assignedMemberId,
        priority: dto.priority || item.priority || TaskPriority.HIGH,
        deadline: dto.deadline || item.dueDate || new Date(Date.now() + 86400000 * 2).toISOString(),
        linkedRecord: {
          id: meeting.id,
          title: meeting.title,
          type: 'meeting',
        },
      },
      dto.assigneeId || 'acting-profile',
      'Meeting Coordinator',
    );

    item.status = 'CONVERTED';
    item.convertedTaskId = createdTask.id;
    meeting.updatedAt = new Date().toISOString();

    meeting.activity.push({
      id: `act-${Date.now()}`,
      action: 'Action item converted to task',
      actorName: 'Acting Profile',
      timestamp: meeting.updatedAt,
      details: `Action item "${item.description}" converted to task "${createdTask.title}" (${createdTask.id})`,
    });

    return {
      actionItem: item,
      task: createdTask,
      alreadyConverted: false,
    };
  }

  // ==========================================
  // SITE VISITS CRUD
  // ==========================================

  findAllSiteVisits(
    workspaceId: string,
    filter?: { status?: string; memberId?: string; date?: string },
  ): SiteVisitItem[] {
    let result = this.siteVisits.filter((v) => v.workspaceId === workspaceId);
    if (filter?.status) result = result.filter((v) => v.status === filter.status);
    if (filter?.date) result = result.filter((v) => v.visitDate === filter.date);
    if (filter?.memberId) result = result.filter((v) => v.responsibleMemberId === filter.memberId);
    return result;
  }

  findSiteVisitById(workspaceId: string, id: string): SiteVisitItem {
    const visit = this.siteVisits.find((v) => v.workspaceId === workspaceId && v.id === id);
    if (!visit) {
      throw new NotFoundException(`Site visit ${id} not found in workspace ${workspaceId}`);
    }
    return visit;
  }

  createSiteVisit(dto: CreateSiteVisitDto): SiteVisitItem {
    if (new Date(dto.endTime) <= new Date(dto.startTime)) {
      throw new BadRequestException('Site visit end time must be after start time.');
    }

    const now = new Date().toISOString();
    const newId = `vis-${Date.now().toString(36)}`;

    const visit: SiteVisitItem = {
      id: newId,
      workspaceId: dto.workspaceId,
      buyerId: dto.buyerId || `byr-${Date.now()}`,
      buyerName: dto.buyerName,
      buyerPhone: dto.buyerPhone,
      projectId: dto.projectId || `prj-${Date.now()}`,
      projectName: dto.projectName,
      projectLocation: dto.projectLocation,
      propertyUnit: dto.propertyUnit,
      visitDate: dto.visitDate,
      startTime: dto.startTime,
      endTime: dto.endTime,
      responsibleMemberId: dto.responsibleMemberId,
      status: MeetingStatus.SCHEDULED,
      notes: dto.notes,
      rescheduleHistory: [],
      activity: [
        {
          id: `act-${Date.now()}`,
          action: 'Site visit scheduled',
          actorName: 'Acting Profile',
          timestamp: now,
          details: `Scheduled property walkthrough for ${dto.buyerName} at ${dto.projectName}`,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    this.siteVisits.unshift(visit);
    return visit;
  }

  updateSiteVisit(workspaceId: string, id: string, dto: UpdateSiteVisitDto): SiteVisitItem {
    const visit = this.findSiteVisitById(workspaceId, id);
    Object.assign(visit, dto);
    visit.updatedAt = new Date().toISOString();
    return visit;
  }

  rescheduleSiteVisit(
    workspaceId: string,
    id: string,
    dto: RescheduleSiteVisitDto,
  ): SiteVisitItem {
    const visit = this.findSiteVisitById(workspaceId, id);
    if (new Date(dto.newEndTime) <= new Date(dto.newStartTime)) {
      throw new BadRequestException('New end time must be after new start time.');
    }

    const now = new Date().toISOString();
    const historyItem: RescheduleEvent = {
      id: `resch-${Date.now()}`,
      oldPlannedStart: visit.startTime,
      oldDeadline: visit.endTime,
      newPlannedStart: dto.newStartTime,
      newDeadline: dto.newEndTime,
      reason: dto.reason,
      actorId: dto.actorId || 'acting-profile',
      actorName: 'Acting Profile',
      timestamp: now,
    };

    visit.rescheduleHistory.push(historyItem);
    visit.startTime = dto.newStartTime;
    visit.endTime = dto.newEndTime;
    visit.visitDate = dto.newStartTime.slice(0, 10);
    visit.status = MeetingStatus.RESCHEDULED;
    visit.updatedAt = now;

    return visit;
  }

  deleteMeeting(workspaceId: string, id: string): void {
    const idx = this.meetings.findIndex((m) => m.workspaceId === workspaceId && m.id === id);
    if (idx === -1) {
      throw new NotFoundException(`Meeting ${id} not found in workspace ${workspaceId}`);
    }
    this.meetings.splice(idx, 1);
  }

  deleteSiteVisit(workspaceId: string, id: string): void {
    const idx = this.siteVisits.findIndex((v) => v.workspaceId === workspaceId && v.id === id);
    if (idx === -1) {
      throw new NotFoundException(`Site visit ${id} not found in workspace ${workspaceId}`);
    }
    this.siteVisits.splice(idx, 1);
  }
}
