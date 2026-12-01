import React, { useState } from 'react';
import {
  GoalStatus,
  ProgressMode,
  TaskPriority,
  type GoalItem,
  type UpdateGoalDto,
} from '@corviin-hub/shared';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { useProfiles } from '@/hooks/useProfiles';

interface EditGoalDialogProps {
  goal: GoalItem | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, dto: UpdateGoalDto) => Promise<void>;
}

function toDateInput(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  } catch {
    return '';
  }
}

export function EditGoalDialog({ goal, open, onClose, onSave }: EditGoalDialogProps) {
  const { data: profiles = [] } = useProfiles();

  const [title, setTitle] = useState('');
  const [expectedOutcome, setExpectedOutcome] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [priority, setPriority] = useState<TaskPriority>(TaskPriority.HIGH);
  const [status, setStatus] = useState<GoalStatus>(GoalStatus.NOT_STARTED);
  const [progressMode, setProgressMode] = useState<ProgressMode>(ProgressMode.MANUAL);
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [hasMetric, setHasMetric] = useState(false);
  const [metricName, setMetricName] = useState('');
  const [metricTargetValue, setMetricTargetValue] = useState('');
  const [metricCurrentValue, setMetricCurrentValue] = useState('');
  const [metricUnit, setMetricUnit] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open && goal) {
      setTitle(goal.title);
      setExpectedOutcome(goal.expectedOutcome);
      setOwnerId(goal.ownerId);
      setStartDate(toDateInput(goal.startDate));
      setTargetDate(toDateInput(goal.targetDate));
      setPriority(goal.priority);
      setStatus(goal.status);
      setProgressMode(goal.progressMode);
      setParticipantIds(goal.participantIds || (goal.ownerId ? [goal.ownerId] : []));
      setHasMetric(Boolean(goal.metric));
      setMetricName(goal.metric?.name || '');
      setMetricTargetValue(goal.metric ? String(goal.metric.targetValue) : '');
      setMetricCurrentValue(goal.metric ? String(goal.metric.currentValue) : '');
      setMetricUnit(goal.metric?.unit || '');
      setError('');
    }
  }, [open, goal]);

  if (!goal) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Goal title is required.');
      return;
    }
    if (!expectedOutcome.trim()) {
      setError('Expected outcome is required.');
      return;
    }
    if (!targetDate) {
      setError('Target date is required.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      await onSave(goal.id, {
        title: title.trim(),
        expectedOutcome: expectedOutcome.trim(),
        ownerId: ownerId || goal.ownerId,
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        targetDate: new Date(targetDate).toISOString(),
        priority,
        status,
        progressMode,
        participantIds,
        isAtRisk: status === GoalStatus.AT_RISK ? true : false,
        metric:
          hasMetric && metricName.trim()
            ? {
                name: metricName.trim(),
                targetValue: Number(metricTargetValue) || 100,
                currentValue: Number(metricCurrentValue) || 0,
                unit: metricUnit.trim() || undefined,
              }
            : undefined,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update goal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit Strategic Goal"
      description="Modify goal details, target timeline, ownership, or quantitative metrics."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {error && (
          <div className="p-3 text-xs bg-danger/10 border border-danger/20 text-danger rounded">
            {error}
          </div>
        )}

        <FormField label="Goal Title" required>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
        </FormField>

        <FormField label="Expected Business Outcome" required>
          <Textarea
            rows={3}
            value={expectedOutcome}
            onChange={(e) => setExpectedOutcome(e.target.value)}
            required
          />
        </FormField>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Goal Owner" required>
            <Select
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              options={profiles.map((p) => ({
                value: p.id,
                label: p.displayName,
              }))}
            />
          </FormField>

          <FormField label="Status" required>
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value as GoalStatus)}
              options={[
                { value: GoalStatus.NOT_STARTED, label: 'Not Started' },
                { value: GoalStatus.IN_PROGRESS, label: 'In Progress' },
                { value: GoalStatus.AT_RISK, label: 'At Risk' },
                { value: GoalStatus.ACHIEVED, label: 'Achieved' },
                { value: GoalStatus.MISSED, label: 'Missed' },
                { value: GoalStatus.CANCELLED, label: 'Cancelled' },
              ]}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <FormField label="Start Date">
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </FormField>

          <FormField label="Target Date" required>
            <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} required />
          </FormField>

          <FormField label="Priority" required>
            <Select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              options={[
                { value: TaskPriority.URGENT, label: 'Urgent' },
                { value: TaskPriority.HIGH, label: 'High' },
                { value: TaskPriority.MEDIUM, label: 'Medium' },
                { value: TaskPriority.LOW, label: 'Low' },
              ]}
            />
          </FormField>
        </div>

        <FormField label="Progress Mode">
          <Select
            value={progressMode}
            onChange={(e) => setProgressMode(e.target.value as ProgressMode)}
            options={[
              { value: ProgressMode.MANUAL, label: 'Manual Percentage' },
              { value: ProgressMode.METRIC_DERIVED, label: 'Metric Derived' },
              { value: ProgressMode.MILESTONE_DERIVED, label: 'Linked Plan Milestones' },
            ]}
          />
        </FormField>

        <FormField label="Contributors / Team Members (Multi-select)">
          <div className="flex flex-wrap gap-1.5 p-2 rounded border border-ch-border bg-surface-muted/20">
            {profiles.map((p) => {
              const selected = participantIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    setParticipantIds((prev) =>
                      prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id],
                    )
                  }
                  className={`px-2.5 py-1 rounded text-xs font-medium border ${
                    selected
                      ? 'bg-accent text-white border-accent'
                      : 'bg-surface text-ch-text-secondary border-ch-border hover:text-ch-text-primary'
                  }`}
                >
                  {p.displayName} ({p.initials})
                </button>
              );
            })}
          </div>
        </FormField>

        <div className="p-3 bg-surface-muted/20 rounded border border-ch-border space-y-3">
          <label className="flex items-center gap-2 text-xs font-medium text-ch-text-primary cursor-pointer">
            <input
              type="checkbox"
              checked={hasMetric}
              onChange={(e) => setHasMetric(e.target.checked)}
              className="rounded border-ch-border"
            />
            Track Quantitative Metric
          </label>
          {hasMetric && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Metric Name">
                <Input value={metricName} onChange={(e) => setMetricName(e.target.value)} placeholder="e.g. Contracts Signed" />
              </FormField>
              <FormField label="Unit (Optional)">
                <Input value={metricUnit} onChange={(e) => setMetricUnit(e.target.value)} placeholder="e.g. clients, INR" />
              </FormField>
              <FormField label="Current Value">
                <Input type="number" value={metricCurrentValue} onChange={(e) => setMetricCurrentValue(e.target.value)} />
              </FormField>
              <FormField label="Target Value">
                <Input type="number" value={metricTargetValue} onChange={(e) => setMetricTargetValue(e.target.value)} />
              </FormField>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-ch-border">
          <Button type="button" variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
