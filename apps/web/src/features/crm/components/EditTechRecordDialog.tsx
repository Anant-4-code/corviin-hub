import React, { useState } from 'react';
import {
  TechRecordCategory,
  type TechCrmRecord,
  type UpdateTechRecordDto,
} from '@corviin-hub/shared';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { useProfiles } from '@/hooks/useProfiles';
import { TECH_CATEGORY_LABELS } from './tech-crm-constants';

interface EditTechRecordDialogProps {
  record: TechCrmRecord | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, dto: UpdateTechRecordDto) => Promise<void>;
}

export function EditTechRecordDialog({ record, open, onClose, onSave }: EditTechRecordDialogProps) {
  const { data: profiles = [] } = useProfiles();

  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<TechRecordCategory>(TechRecordCategory.LEAD);
  const [assignedMemberId, setAssignedMemberId] = useState('');
  const [serviceType, setServiceType] = useState('');
  const [estimatedBudget, setEstimatedBudget] = useState('');
  const [location, setLocation] = useState('');
  const [website, setWebsite] = useState('');
  const [requirementSummary, setRequirementSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open && record) {
      setName(record.name || '');
      setCompany(record.company || '');
      setPhone(record.phone || '');
      setEmail(record.email || '');
      setCategory(record.category || TechRecordCategory.LEAD);
      setAssignedMemberId(record.assignedMemberId || '');
      setServiceType(record.serviceType || '');
      setEstimatedBudget(record.estimatedBudget ? String(record.estimatedBudget) : '');
      setLocation(record.location || '');
      setWebsite(record.website || '');
      setRequirementSummary(record.requirementSummary || '');
      setNotes(record.notes || '');
      setError('');
    }
  }, [open, record]);

  if (!record) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Contact name is required.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      const member = profiles.find((p) => p.id === assignedMemberId);
      await onSave(record.id, {
        name: name.trim(),
        company: company.trim() || undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        category,
        assignedMemberId: assignedMemberId || undefined,
        assignedMemberName: member?.displayName || undefined,
        serviceType: serviceType.trim() || undefined,
        estimatedBudget: estimatedBudget ? Number(estimatedBudget) : undefined,
        location: location.trim() || undefined,
        website: website.trim() || undefined,
        requirementSummary: requirementSummary.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit Tech CRM Record"
      description="Update contact, company, requirements, budget, or ownership."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {error && (
          <div className="p-3 text-xs bg-danger/10 border border-danger/20 text-danger rounded">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Contact Name" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
          </FormField>
          <FormField label="Company">
            <Input value={company} onChange={(e) => setCompany(e.target.value)} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Phone">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </FormField>
          <FormField label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Category">
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value as TechRecordCategory)}
              options={Object.entries(TECH_CATEGORY_LABELS).map(([val, label]) => ({
                value: val,
                label,
              }))}
            />
          </FormField>
          <FormField label="Assigned Member">
            <Select
              value={assignedMemberId}
              onChange={(e) => setAssignedMemberId(e.target.value)}
              options={[
                { value: '', label: 'Unassigned' },
                ...profiles.map((p) => ({ value: p.id, label: p.displayName })),
              ]}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Service Type">
            <Input value={serviceType} onChange={(e) => setServiceType(e.target.value)} placeholder="e.g. Web App, AI Automation" />
          </FormField>
          <FormField label="Estimated Budget">
            <Input type="number" value={estimatedBudget} onChange={(e) => setEstimatedBudget(e.target.value)} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Location">
            <Input value={location} onChange={(e) => setLocation(e.target.value)} />
          </FormField>
          <FormField label="Website">
            <Input value={website} onChange={(e) => setWebsite(e.target.value)} />
          </FormField>
        </div>

        <FormField label="Requirement Summary">
          <Textarea rows={2} value={requirementSummary} onChange={(e) => setRequirementSummary(e.target.value)} />
        </FormField>

        <FormField label="Notes">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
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
