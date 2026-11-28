import React, { useState } from 'react';
import {
  CampaignStage,
  CreateCampaignTaskDto,
  Profile,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '@corviin-hub/shared';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { PriorityIndicator } from '@/components/ui/PriorityIndicator';
import { CheckSquare, Circle, CheckCircle2, Plus, Calendar } from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  STAGE_META_MAP,
  cleanTaskDescription,
  extractTaskStage,
  formatShortDate,
  getReadablePriority,
} from '../campaignHelpers';

interface CampaignTasksSectionProps {
  campaignId: string;
  viewedStage: CampaignStage;
  defaultDeadline: string;
  defaultAssigneeId: string;
  tasks: TaskItem[];
  profiles: Profile[];
  isLoading: boolean;
  onCreateTask: (dto: CreateCampaignTaskDto) => Promise<void>;
  onToggleTaskComplete: (task: TaskItem) => Promise<void>;
}

export function CampaignTasksSection({
  viewedStage,
  defaultDeadline,
  defaultAssigneeId,
  tasks,
  profiles,
  isLoading,
  onCreateTask,
  onToggleTaskComplete,
}: CampaignTasksSectionProps) {
  const [scope, setScope] = useState<'stage' | 'all'>('stage');
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [assigneeId, setAssigneeId] = useState(defaultAssigneeId);
  const [priority, setPriority] = useState<TaskPriority>(TaskPriority.HIGH);
  const [deadline, setDeadline] = useState(defaultDeadline ? defaultDeadline.slice(0, 10) : '');
  const [isCreating, setIsCreating] = useState(false);

  const stageMeta = STAGE_META_MAP[viewedStage];

  const stageTasks = tasks.filter((t) => extractTaskStage(t) === viewedStage);
  const visibleTasks = scope === 'stage' ? stageTasks : tasks;

  const getMemberName = (id: string) =>
    profiles.find((p) => p.id === id)?.displayName || id;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsCreating(true);
    try {
      await onCreateTask({
        title: title.trim(),
        assigneeId: assigneeId || defaultAssigneeId,
        priority,
        deadline: deadline ? new Date(deadline).toISOString() : defaultDeadline,
        stage: viewedStage,
      });
      setTitle('');
      setShowAddForm(false);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex-wrap">
        <div className="flex items-center gap-2">
          <CheckSquare size={16} className="text-accent shrink-0" />
          <div>
            <h2 className="text-sm font-bold text-ch-text-primary">
              Campaign & Stage Tasks
            </h2>
            <p className="text-xs text-ch-text-secondary">
              Synced directly with My Tasks & All Tasks.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-control border border-ch-border overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => setScope('stage')}
              className={cn(
                'px-2.5 py-1.5 font-medium',
                scope === 'stage'
                  ? 'bg-accent text-accent-foreground'
                  : 'bg-surface text-ch-text-secondary hover:bg-surface-muted',
              )}
            >
              Stage {stageMeta.stepNumber} ({stageTasks.length})
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={cn(
                'px-2.5 py-1.5 font-medium border-l border-ch-border',
                scope === 'all'
                  ? 'bg-accent text-accent-foreground'
                  : 'bg-surface text-ch-text-secondary hover:bg-surface-muted',
              )}
            >
              All Tasks ({tasks.length})
            </button>
          </div>

          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            <Plus size={14} />
            <span>Add Task</span>
          </Button>
        </div>
      </CardHeader>

      <CardBody className="space-y-3">
        {showAddForm && (
          <form
            onSubmit={handleSubmit}
            className="p-3 rounded-card border border-ch-border bg-surface-muted/40 space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
              <div className="md:col-span-5">
                <Input
                  label={`Task for Stage ${stageMeta.stepNumber}: ${stageMeta.shortLabel}`}
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Finalize hook & B-roll checklist"
                />
              </div>
              <div className="md:col-span-3">
                <Select
                  label="Assignee"
                  value={assigneeId}
                  options={profiles.map((p) => ({ value: p.id, label: p.displayName }))}
                  onChange={(e) => setAssigneeId(e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <Select
                  label="Priority"
                  value={priority}
                  options={Object.values(TaskPriority).map((p) => ({
                    value: p,
                    label: getReadablePriority(p),
                  }))}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                />
              </div>
              <div className="md:col-span-2">
                <Input
                  label="Due Date"
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowAddForm(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                variant="primary"
                loading={isCreating}
                disabled={!title.trim()}
              >
                Create Stage Task
              </Button>
            </div>
          </form>
        )}

        {isLoading ? (
          <p className="text-xs text-ch-text-muted py-4 text-center">Loading linked tasks...</p>
        ) : visibleTasks.length === 0 ? (
          <p className="text-xs text-ch-text-muted py-4 text-center">
            {scope === 'stage'
              ? `No tasks tagged to Stage ${stageMeta.stepNumber} (${stageMeta.label}) yet.`
              : 'No tasks linked to this campaign yet.'}
          </p>
        ) : (
          <ul className="divide-y divide-ch-border border border-ch-border rounded-card overflow-hidden">
            {visibleTasks.map((task) => {
              const isDone = task.status === TaskStatus.COMPLETED;
              const taskStage = extractTaskStage(task);
              const extraNote = cleanTaskDescription(task.description);

              return (
                <li
                  key={task.id}
                  className="px-3 py-2.5 bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onToggleTaskComplete(task)}
                      aria-label={
                        isDone
                          ? `Reopen task ${task.title}`
                          : `Complete task ${task.title}`
                      }
                      className="mt-0.5 text-ch-text-muted hover:text-accent shrink-0"
                    >
                      {isDone ? (
                        <CheckCircle2 size={16} className="text-success" />
                      ) : (
                        <Circle size={16} />
                      )}
                    </button>

                    <div className="min-w-0 space-y-0.5">
                      <p
                        className={cn(
                          'text-xs sm:text-sm font-medium break-words',
                          isDone
                            ? 'line-through text-ch-text-muted'
                            : 'text-ch-text-primary',
                        )}
                      >
                        {task.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ch-text-secondary">
                        <span>Assignee: {getMemberName(task.assigneeId)}</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={11} />
                          Due {formatShortDate(task.deadline)}
                        </span>
                        {taskStage && scope === 'all' && (
                          <span className="px-1.5 py-0.2 rounded bg-surface-muted border border-ch-border text-[10px]">
                            Stage {STAGE_META_MAP[taskStage].stepNumber}:{' '}
                            {STAGE_META_MAP[taskStage].shortLabel}
                          </span>
                        )}
                      </div>
                      {extraNote && (
                        <p className="text-xs text-ch-text-secondary">{extraNote}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                    <PriorityIndicator priority={task.priority} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

