import React, { useState } from 'react';
import {
  ContentPlatform,
  TaskPriority,
  type CampaignItem,
  type UpdateCampaignDto,
} from '@corviin-hub/shared';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { useProfiles } from '@/hooks/useProfiles';

interface EditCampaignDialogProps {
  campaign: CampaignItem | null;
  open: boolean;
  onClose: () => void;
  onSave: (dto: UpdateCampaignDto) => Promise<void>;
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

export function EditCampaignDialog({ campaign, open, onClose, onSave }: EditCampaignDialogProps) {
  const { data: profiles = [] } = useProfiles();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [objective, setObjective] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [platform, setPlatform] = useState<ContentPlatform>(ContentPlatform.INSTAGRAM);
  const [priority, setPriority] = useState<TaskPriority>(TaskPriority.MEDIUM);
  const [targetPublishDate, setTargetPublishDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open && campaign) {
      setTitle(campaign.title || '');
      setDescription(campaign.description || '');
      setObjective(campaign.objective || '');
      setTargetAudience(campaign.targetAudience || '');
      setOwnerId(campaign.ownerId || '');
      setPlatform(campaign.platform || ContentPlatform.INSTAGRAM);
      setPriority(campaign.priority || TaskPriority.MEDIUM);
      setTargetPublishDate(toDateInput(campaign.targetPublishDate));
      setError('');
    }
  }, [open, campaign]);

  if (!campaign) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Campaign title is required.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      await onSave({
        title: title.trim(),
        description: description.trim() || undefined,
        objective: objective.trim() || undefined,
        targetAudience: targetAudience.trim() || undefined,
        ownerId: ownerId || campaign.ownerId,
        platform,
        priority,
        targetPublishDate: targetPublishDate ? new Date(targetPublishDate).toISOString() : undefined,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update campaign.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit Campaign"
      description="Update campaign details, platform, ownership, or target publish date."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {error && (
          <div className="p-3 text-xs bg-danger/10 border border-danger/20 text-danger rounded">
            {error}
          </div>
        )}

        <FormField label="Campaign Title" required>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
        </FormField>

        <FormField label="Description">
          <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </FormField>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Platform">
            <Select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as ContentPlatform)}
              options={Object.values(ContentPlatform).map((p) => ({
                value: p,
                label: p.replace(/_/g, ' '),
              }))}
            />
          </FormField>
          <FormField label="Priority">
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Campaign Owner">
            <Select
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              options={profiles.map((p) => ({ value: p.id, label: p.displayName }))}
            />
          </FormField>
          <FormField label="Target Publish Date">
            <Input
              type="date"
              value={targetPublishDate}
              onChange={(e) => setTargetPublishDate(e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Objective">
          <Input value={objective} onChange={(e) => setObjective(e.target.value)} />
        </FormField>

        <FormField label="Target Audience">
          <Input value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)} />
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
