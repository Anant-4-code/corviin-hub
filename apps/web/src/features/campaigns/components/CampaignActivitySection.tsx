import React, { useState } from 'react';
import {
  CampaignStageHistoryItem,
  TaskActivityEvent,
} from '@corviin-hub/shared';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { ActivityTimeline, TimelineEvent } from '@/components/ui/ActivityTimeline';
import { History, ChevronDown, ChevronRight } from 'lucide-react';
import { STAGE_META_MAP, formatDateTime } from '../campaignHelpers';

interface CampaignActivitySectionProps {
  stageHistory: CampaignStageHistoryItem[];
  activity: TaskActivityEvent[];
}

export function CampaignActivitySection({
  stageHistory,
  activity,
}: CampaignActivitySectionProps) {
  const [expanded, setExpanded] = useState(false);

  const combinedEvents: TimelineEvent[] = [
    ...stageHistory.map((h) => ({
      id: `stage-${h.id}`,
      actorName: h.actorName,
      action: `moved campaign to ${STAGE_META_MAP[h.toStage]?.label || h.toStage}`,
      timestamp: formatDateTime(h.timestamp),
      details: h.notes,
      rawTs: new Date(h.timestamp).getTime(),
    })),
    ...activity.map((a) => ({
      id: `act-${a.id}`,
      actorName: a.actorName,
      action: a.action,
      timestamp: formatDateTime(a.timestamp),
      details: a.details,
      rawTs: new Date(a.timestamp).getTime(),
    })),
  ]
    .sort((a, b) => (b.rawTs || 0) - (a.rawTs || 0))
    .map(({ rawTs: _unused, ...rest }) => rest);

  return (
    <Card>
      <CardHeader>
        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          aria-expanded={expanded}
          className="flex items-center justify-between w-full text-left gap-2"
        >
          <div className="flex items-center gap-2">
            {expanded ? (
              <ChevronDown size={16} className="text-ch-text-muted shrink-0" />
            ) : (
              <ChevronRight size={16} className="text-ch-text-muted shrink-0" />
            )}
            <History size={15} className="text-accent shrink-0" />
            <span className="text-sm font-bold text-ch-text-primary">
              Stage Audit History & Activity
            </span>
            <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-surface-muted border border-ch-border text-ch-text-secondary">
              {combinedEvents.length}
            </span>
          </div>
          <span className="text-xs text-ch-text-secondary shrink-0">
            {expanded ? 'Hide timeline' : 'Show timeline'}
          </span>
        </button>
      </CardHeader>

      {expanded && (
        <CardBody>
          <ActivityTimeline events={combinedEvents} />
        </CardBody>
      )}
    </Card>
  );
}

