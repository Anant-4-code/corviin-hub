import React, { useState } from 'react';
import { TaskPriority, type TaskItem, type UpdateTaskDto } from '@corviin-hub/shared';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { useProfiles } from '@/hooks/useProfiles';

interface EditTaskDialogProps {
  task: TaskItem | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, dto: UpdateTaskDto) => Promise<void>;
}

function toDatetimeLocal(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '';
  }
}

export function EditTaskDialog({ task, open, onClose, onSave }: EditTaskDialogProps) {
  const { data: profiles = [] } = useProfiles();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [priority, setPriority] = useState<TaskPriority>(TaskPriority.MEDIUM);
  const [plannedStart, setPlannedStart] = useState('');
  const [deadline, setDeadline] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open && task) {
      setTitle(task.title);
      setDescription(task.description || '');
      const initialIds =
        task.assigneeIds && task.assigneeIds.length > 0
          ? task.assigneeIds
          : task.assigneeId
            ? [task.assigneeId]
            : [];
      setAssigneeIds(initialIds);
      setPriority(task.priority);
      setPlannedStart(toDatetimeLocal(task.plannedStart));
      setDeadline(toDatetimeLocal(task.deadline));
      setError('');
    }
  }, [open, task]);

  if (!task) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }
    if (!deadline) {
      setError('Task deadline is required.');
      return;
    }
    if (assigneeIds.length === 0) {
      setError('At least one assignee is required.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      await onSave(task.id, {
        title: title.trim(),
        description: description.trim(),
        priority,
        assigneeId: assigneeIds[0],
        assigneeIds,
        plannedStart: plannedStart ? new Date(plannedStart).toISOString() : undefined,
        deadline: new Date(deadline).toISOString(),
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit Task"
      description="Update task details, schedule, priority, or assignees."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {error && (
          <div className="p-3 text-xs bg-danger/10 border border-danger/20 text-danger rounded">
            {error}
          </div>
        )}

        <FormField label="Task Title" required>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            autoFocus
          />
        </FormField>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Assignees (Multi-select)" required>
            <div className="flex flex-wrap gap-1.5 p-2 rounded border border-ch-border bg-surface-muted/20">
              {profiles.map((p) => {
                const selected = assigneeIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setAssigneeIds((prev) =>
                        prev.includes(p.id)
                          ? prev.length > 1
                            ? prev.filter((id) => id !== p.id)
                            : prev
                          : [...prev, p.id],
                      );
                    }}
                    className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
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

          <FormField label="Priority" required>
            <Select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              options={[
                { value: TaskPriority.URGENT, label: 'Urgent (Highest focus)' },
                { value: TaskPriority.HIGH, label: 'High Priority' },
                { value: TaskPriority.MEDIUM, label: 'Medium Priority' },
                { value: TaskPriority.LOW, label: 'Low Priority' },
              ]}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Planned Start (Optional)">
            <Input
              type="datetime-local"
              value={plannedStart}
              onChange={(e) => setPlannedStart(e.target.value)}
            />
          </FormField>

          <FormField label="Deadline" required>
            <Input
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              required
            />
          </FormField>
        </div>

        <FormField label="Description">
          <Textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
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
