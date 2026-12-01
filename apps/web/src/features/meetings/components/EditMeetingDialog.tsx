import React, { useState } from 'react';
import {
  MeetingCategory,
  MeetingStatus,
  type MeetingItem,
  type UpdateMeetingDto,
} from '@corviin-hub/shared';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { useProfiles } from '@/hooks/useProfiles';
import { MEETING_CATEGORY_CONFIG, MEETING_STATUS_CONFIG } from './meeting-constants';

interface EditMeetingDialogProps {
  meeting: MeetingItem | null;
  open: boolean;
  onClose: () => void;
  onSave: (dto: UpdateMeetingDto) => Promise<void>;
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

export function EditMeetingDialog({ meeting, open, onClose, onSave }: EditMeetingDialogProps) {
  const { data: profiles = [] } = useProfiles();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MeetingCategory>(MeetingCategory.INTERNAL_SYNC);
  const [status, setStatus] = useState<MeetingStatus>(MeetingStatus.SCHEDULED);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [location, setLocation] = useState('');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [agenda, setAgenda] = useState('');
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open && meeting) {
      setTitle(meeting.title || '');
      setCategory(meeting.category);
      setStatus(meeting.status);
      setStartTime(toDatetimeLocal(meeting.startTime));
      setEndTime(toDatetimeLocal(meeting.endTime));
      setLocation(meeting.location || '');
      setMeetingUrl(meeting.meetingUrl || '');
      setPhoneNumber(meeting.phoneNumber || '');
      setAgenda(meeting.agenda || '');
      setParticipantIds(meeting.participantIds || []);
      setError('');
    }
  }, [open, meeting]);

  if (!meeting) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Meeting title is required.');
      return;
    }
    if (!startTime || !endTime) {
      setError('Start and end times are required.');
      return;
    }
    const startIso = new Date(startTime).toISOString();
    const endIso = new Date(endTime).toISOString();
    if (endIso <= startIso) {
      setError('End time must be after start time.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      await onSave({
        title: title.trim(),
        category,
        status,
        date: startIso.slice(0, 10),
        startTime: startIso,
        endTime: endIso,
        location: location.trim() || undefined,
        meetingUrl: meetingUrl.trim() || undefined,
        phoneNumber: phoneNumber.trim() || undefined,
        agenda: agenda.trim() || undefined,
        participantIds,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update meeting.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit Meeting"
      description="Update meeting title, schedule, venue/link, category, or agenda."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {error && (
          <div className="p-3 text-xs bg-danger/10 border border-danger/20 text-danger rounded">
            {error}
          </div>
        )}

        <FormField label="Meeting Title" required>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
        </FormField>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Category">
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value as MeetingCategory)}
              options={Object.entries(MEETING_CATEGORY_CONFIG).map(([val, cfg]) => ({
                value: val,
                label: cfg.label,
              }))}
            />
          </FormField>
          <FormField label="Status">
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value as MeetingStatus)}
              options={Object.entries(MEETING_STATUS_CONFIG).map(([val, cfg]) => ({
                value: val,
                label: cfg.label,
              }))}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Start Time" required>
            <Input
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
            />
          </FormField>
          <FormField label="End Time" required>
            <Input
              type="datetime-local"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <FormField label="Location / Venue">
            <Input value={location} onChange={(e) => setLocation(e.target.value)} />
          </FormField>
          <FormField label="Meeting URL">
            <Input value={meetingUrl} onChange={(e) => setMeetingUrl(e.target.value)} placeholder="https://meet.google.com/..." />
          </FormField>
          <FormField label="Phone Number">
            <Input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />
          </FormField>
        </div>

        <FormField label="Agenda">
          <Textarea rows={3} value={agenda} onChange={(e) => setAgenda(e.target.value)} />
        </FormField>

        <FormField label="Participants (Multi-select)">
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
