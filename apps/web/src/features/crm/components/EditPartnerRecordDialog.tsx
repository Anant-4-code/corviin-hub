import React, { useState } from 'react';
import {
  RealEstatePartnerType,
  type RealEstatePartnerRecord,
  type UpdatePartnerRecordDto,
} from '@corviin-hub/shared';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { useProfiles } from '@/hooks/useProfiles';
import { PARTNER_TYPE_LABELS } from './partner-crm-constants';

interface EditPartnerRecordDialogProps {
  partner: RealEstatePartnerRecord | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, dto: UpdatePartnerRecordDto) => Promise<void>;
}

export function EditPartnerRecordDialog({ partner, open, onClose, onSave }: EditPartnerRecordDialogProps) {
  const { data: profiles = [] } = useProfiles();

  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [partnerType, setPartnerType] = useState<RealEstatePartnerType>(RealEstatePartnerType.DEVELOPER);
  const [assignedMemberId, setAssignedMemberId] = useState('');
  const [location, setLocation] = useState('');
  const [website, setWebsite] = useState('');
  const [partnershipInterest, setPartnershipInterest] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open && partner) {
      setCompanyName(partner.companyName || '');
      setContactPerson(partner.contactPerson || '');
      setPhone(partner.phone || '');
      setEmail(partner.email || '');
      setPartnerType(partner.partnerType || RealEstatePartnerType.DEVELOPER);
      setAssignedMemberId(partner.assignedMemberId || '');
      setLocation(partner.location || '');
      setWebsite(partner.website || '');
      setPartnershipInterest(partner.partnershipInterest || '');
      setNotes(partner.notes || '');
      setError('');
    }
  }, [open, partner]);

  if (!partner) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      setError('Company name is required.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      const member = profiles.find((p) => p.id === assignedMemberId);
      await onSave(partner.id, {
        companyName: companyName.trim(),
        contactPerson: contactPerson.trim() || undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        partnerType,
        assignedMemberId: assignedMemberId || undefined,
        assignedMemberName: member?.displayName || undefined,
        location: location.trim() || undefined,
        website: website.trim() || undefined,
        partnershipInterest: partnershipInterest.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update partner record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit Partner Record"
      description="Update partner organization, contact, category, or ownership."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {error && (
          <div className="p-3 text-xs bg-danger/10 border border-danger/20 text-danger rounded">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Company / Organization" required>
            <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} required autoFocus />
          </FormField>
          <FormField label="Contact Person">
            <Input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} />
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
          <FormField label="Partner Category">
            <Select
              value={partnerType}
              onChange={(e) => setPartnerType(e.target.value as RealEstatePartnerType)}
              options={Object.entries(PARTNER_TYPE_LABELS).map(([val, label]) => ({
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
          <FormField label="Location">
            <Input value={location} onChange={(e) => setLocation(e.target.value)} />
          </FormField>
          <FormField label="Website">
            <Input value={website} onChange={(e) => setWebsite(e.target.value)} />
          </FormField>
        </div>

        <FormField label="Partnership Interest">
          <Input value={partnershipInterest} onChange={(e) => setPartnershipInterest(e.target.value)} />
        </FormField>

        <FormField label="Notes">
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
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
