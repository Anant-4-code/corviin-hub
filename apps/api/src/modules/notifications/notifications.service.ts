import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  InAppNotificationItem,
  AuditEventItem,
  EmitEventDto,
  NotificationFilterQuery,
  AuditEventFilterQuery,
  NotificationType,
  AuditEntityType,
  AuditAction,
} from '@corviin-hub/shared';

@Injectable()
export class NotificationsService {
  // Deterministic in-memory In-App Notifications repository
  private notifications: InAppNotificationItem[] = [];
  private auditEvents: AuditEventItem[] = [];

  /**
   * Fetch user notifications filtered by workspace and recipient
   */
  getNotifications(filter: NotificationFilterQuery): InAppNotificationItem[] {
    if (!filter.workspaceId) {
      throw new BadRequestException('workspaceId is required.');
    }

    let items = this.notifications.filter((n) => n.workspaceId === filter.workspaceId);

    if (filter.profileId) {
      items = items.filter((n) => n.recipientId === filter.profileId);
    }
    if (filter.unreadOnly) {
      items = items.filter((n) => !n.isRead);
    }
    if (filter.type) {
      items = items.filter((n) => n.type === filter.type);
    }

    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  /**
   * Get unread notification count
   */
  getUnreadCount(workspaceId: string, recipientId?: string): { count: number } {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required.');
    }

    let items = this.notifications.filter(
      (n) => n.workspaceId === workspaceId && !n.isRead,
    );

    if (recipientId) {
      items = items.filter((n) => n.recipientId === recipientId);
    }

    return { count: items.length };
  }

  /**
   * Mark notification as read or unread
   */
  markAsRead(id: string, isRead: boolean = true): InAppNotificationItem {
    const notif = this.notifications.find((n) => n.id === id);
    if (!notif) {
      throw new NotFoundException(`Notification with ID ${id} not found.`);
    }

    notif.isRead = isRead;
    notif.readAt = isRead ? new Date().toISOString() : undefined;
    return notif;
  }

  /**
   * Mark all notifications as read for recipient in workspace
   */
  markAllAsRead(workspaceId: string, recipientId: string): { updatedCount: number } {
    if (!workspaceId || !recipientId) {
      throw new BadRequestException('workspaceId and recipientId are required.');
    }

    let count = 0;
    this.notifications.forEach((n) => {
      if (n.workspaceId === workspaceId && n.recipientId === recipientId && !n.isRead) {
        n.isRead = true;
        n.readAt = new Date().toISOString();
        count++;
      }
    });

    return { updatedCount: count };
  }

  /**
   * Fetch workspace audit activity timeline
   */
  getAuditEvents(filter: AuditEventFilterQuery): AuditEventItem[] {
    if (!filter.workspaceId) {
      throw new BadRequestException('workspaceId is required.');
    }

    let events = this.auditEvents.filter((e) => e.workspaceId === filter.workspaceId);

    if (filter.entityType) {
      events = events.filter((e) => e.entityType === filter.entityType);
    }
    if (filter.entityId) {
      events = events.filter((e) => e.entityId === filter.entityId);
    }
    if (filter.actorId) {
      events = events.filter((e) => e.actorId === filter.actorId);
    }
    if (filter.action) {
      events = events.filter((e) => e.action === filter.action);
    }

    return events.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  }

  /**
   * Get single audit event detail
   */
  getAuditEventById(id: string): AuditEventItem {
    const event = this.auditEvents.find((e) => e.id === id);
    if (!event) {
      throw new NotFoundException(`Audit event with ID ${id} not found.`);
    }
    return event;
  }

  /**
   * Redact sensitive credentials and tokens from audit event payloads
   */
  private sanitizeAuditValues(values: unknown): unknown {
    if (!values || typeof values !== 'object') return values;
    if (Array.isArray(values)) {
      return values.map((item) => this.sanitizeAuditValues(item));
    }
    const sanitized: Record<string, unknown> = {};
    const SENSITIVE_KEYS = /password|token|secret|accesskey|auth|presigned|credential|privatekey/i;

    for (const [key, val] of Object.entries(values as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.test(key)) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof val === 'string' && (val.includes('X-Amz-Signature') || val.includes('token='))) {
        sanitized[key] = '[REDACTED_URL]';
      } else if (typeof val === 'object' && val !== null) {
        sanitized[key] = this.sanitizeAuditValues(val);
      } else {
        sanitized[key] = val;
      }
    }
    return sanitized;
  }

  /**
   * Check if recipient personal preferences allow delivering this notification type
   */
  shouldDeliverNotification(
    recipientPreferences: Record<string, boolean> | undefined,
    type: NotificationType,
  ): boolean {
    if (!recipientPreferences) return true;
    if (recipientPreferences.inAppChannel === false) return false;

    switch (type) {
      case NotificationType.TASK_ASSIGNED:
        return recipientPreferences.taskAssignments !== false;
      case NotificationType.TASK_OVERDUE:
        return recipientPreferences.overdueAlerts !== false;
      case NotificationType.TASK_DUE_SOON:
        return recipientPreferences.deadlineReminders !== false;
      case NotificationType.CAMPAIGN_DEADLINE:
      case NotificationType.CAMPAIGN_REVIEW_PENDING:
        return recipientPreferences.campaignMilestones !== false;
      case NotificationType.MEETING_APPROACHING:
      case NotificationType.MEETING_RESCHEDULED:
        return recipientPreferences.meetingReminders !== false;
      default:
        return true;
    }
  }

  /**
   * Emit domain event and trigger notification delivery rules
   */
  emitEvent(
    dto: EmitEventDto & { recipientPreferences?: Record<string, boolean> },
  ): { eventId: string; notificationId?: string; suppressedByPreferences?: boolean } {
    if (!dto.workspaceId || !dto.entityType || !dto.entityId || !dto.action || !dto.actorId) {
      throw new BadRequestException('Missing required event emission fields.');
    }

    const eventId = `evt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const auditEvent: AuditEventItem = {
      id: eventId,
      workspaceId: dto.workspaceId,
      entityType: dto.entityType,
      entityId: dto.entityId,
      entityTitle: dto.entityTitle || `${dto.entityType} #${dto.entityId}`,
      action: dto.action,
      actorId: dto.actorId,
      actorName: dto.actorName || 'Acting Member',
      timestamp: new Date().toISOString(),
      changeSummary: dto.changeSummary,
      previousValues: this.sanitizeAuditValues(dto.previousValues) as any,
      newValues: this.sanitizeAuditValues(dto.newValues) as any,
      reason: dto.reason,
      correlationId: `corr-${Date.now()}`,
    };

    // Immutable append to audit log
    this.auditEvents.unshift(auditEvent);

    let notificationId: string | undefined;
    let suppressedByPreferences = false;

    // Trigger user notification if recipient specified
    if (dto.notification) {
      // Preference evaluation: check if recipient has suppressed this notification category
      const prefs = dto.recipientPreferences;
      if (!this.shouldDeliverNotification(prefs, dto.notification.type)) {
        suppressedByPreferences = true;
      } else {
        // Deduplication check: do not create duplicate unread notification for same recipient, entity, and type within last 5 minutes
        const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
        const existing = this.notifications.find(
          (n) =>
            n.workspaceId === dto.workspaceId &&
            n.recipientId === dto.notification!.recipientId &&
            n.entityId === dto.entityId &&
            n.type === dto.notification!.type &&
            !n.isRead &&
            new Date(n.createdAt).getTime() > fiveMinutesAgo,
        );

        if (!existing) {
          notificationId = `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
          const notif: InAppNotificationItem = {
            id: notificationId,
            workspaceId: dto.workspaceId,
            recipientId: dto.notification.recipientId,
            actorId: dto.actorId,
            actorName: dto.actorName || 'Acting Member',
            type: dto.notification.type,
            title: dto.notification.title,
            message: dto.notification.message,
            entityType: dto.entityType,
            entityId: dto.entityId,
            actionDestination: dto.notification.actionDestination,
            isRead: false,
            createdAt: new Date().toISOString(),
          };
          this.notifications.unshift(notif);
        } else {
          notificationId = existing.id;
        }
      }
    }

    return { eventId, notificationId, suppressedByPreferences };
  }

  deleteNotification(workspaceId: string, id: string): void {
    const idx = this.notifications.findIndex(
      (n) => n.id === id && n.workspaceId === workspaceId,
    );
    if (idx === -1) {
      throw new NotFoundException(`Notification "${id}" not found.`);
    }
    this.notifications.splice(idx, 1);
  }
}

