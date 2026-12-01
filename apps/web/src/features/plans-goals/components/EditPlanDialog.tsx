import React, { useState } from 'react';
import {
  PlanStatus,
  TaskPriority,
  type GoalItem,
  type PlanItem,
  type UpdatePlanDto,
} from '@corviin-hub/shared';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { useProfiles } from '@/hooks/useProfiles';

interface EditPlanDialogProps {
  plan: PlanItem | null;
  goals?: GoalItem[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, dto: UpdatePlanDto) => Promise<void>;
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

export function EditPlanDialog({ plan, goals = [], open, onClose, onSave }: EditPlanDialogProps) {
  const { data: profiles = [] } = useProfiles();

  const [title, setTitle] = useState('');
  const [strategySummary, setStrategySummary] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [goalId, setGoalId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [priority, setPriority] = useState<TaskPriority>(TaskPriority.MEDIUM);
  const [status, setStatus] = useState<PlanStatus>(PlanStatus.ACTIVE);
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open && plan) {
      setTitle(plan.title);
      setStrategySummary(plan.strategySummary);
      setOwnerId(plan.ownerId);
      setGoalId(plan.goalId || '');
      setStartDate(toDateInput(plan.startDate));
      setTargetDate(toDateInput(plan.targetDate));
      setPriority(plan.priority);
      setStatus(plan.status);
      setParticipantIds(plan.participantIds || (plan.ownerId ? [plan.ownerId] : []));
      setError('');
    }
  }, [open, plan]);

  if (!plan) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Plan title is required.');
      return;
    }
    if (!strategySummary.trim()) {
      setError('Strategy summary is required.');
      return;
    }
    if (!startDate || !targetDate) {
      setError('Start and target dates are required.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      await onSave(plan.id, {
        title: title.trim(),
        strategySummary: strategySummary.trim(),
        ownerId: ownerId || plan.ownerId,
        goalId: goalId || '',
        startDate: new Date(startDate).toISOString(),
        targetDate: new Date(targetDate).toISOString(),
        priority,
        status,
        participantIds,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update plan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit Execution Plan"
      description="Update plan strategy, timeline, linked goal, status, or ownership."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {error && (
          <div className="p-3 text-xs bg-danger/10 border border-danger/20 text-danger rounded">
            {error}
          </div>
        )}

        <FormField label="Plan Title" required>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
        </FormField>

        {goals.length > 0 && (
          <FormField label="Supporting Strategic Goal (Optional)">
            <Select
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              options={[
                { value: '', label: 'None (Standalone Plan)' },
                ...goals.map((g) => ({ value: g.id, label: g.title })),
              ]}
            />
          </FormField>
        )}

        <FormField label="Strategy Summary" required>
          <Textarea
            rows={3}
            value={strategySummary}
            onChange={(e) => setStrategySummary(e.target.value)}
            required
          />
        </FormField>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Plan Owner" required>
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
              onChange={(e) => setStatus(e.target.value as PlanStatus)}
              options={[
                { value: PlanStatus.DRAFT, label: 'Draft' },
                { value: PlanStatus.ACTIVE, label: 'Active' },
                { value: PlanStatus.ON_HOLD, label: 'On Hold' },
                { value: PlanStatus.COMPLETED, label: 'Completed' },
                { value: PlanStatus.ARCHIVED, label: 'Archived' },
              ]}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <FormField label="Start Date" required>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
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
