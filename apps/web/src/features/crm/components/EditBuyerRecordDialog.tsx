import React, { useState } from 'react';
import {
  BuyerPropertyConfiguration,
  BuyerPropertyType,
  BuyerBuyingTimeline,
  BuyerPurchasePurpose,
  type RealEstateBuyerRecord,
  type UpdateBuyerRecordDto,
} from '@corviin-hub/shared';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { FormField } from '@/components/ui/FormField';
import { useProfiles } from '@/hooks/useProfiles';
import {
  BUYER_CONFIGURATION_LABELS,
  BUYER_PROPERTY_TYPE_LABELS,
  BUYER_TIMELINE_LABELS,
  BUYER_PURPOSE_LABELS,
} from './buyer-crm-constants';

interface EditBuyerRecordDialogProps {
  buyer: RealEstateBuyerRecord | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, dto: UpdateBuyerRecordDto) => Promise<void>;
}

export function EditBuyerRecordDialog({ buyer, open, onClose, onSave }: EditBuyerRecordDialogProps) {
  const { data: profiles = [] } = useProfiles();

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [locality, setLocality] = useState('');
  const [propertyType, setPropertyType] = useState<string>('');
  const [configuration, setConfiguration] = useState<string>('');
  const [minBudget, setMinBudget] = useState('');
  const [maxBudget, setMaxBudget] = useState('');
  const [buyingTimeline, setBuyingTimeline] = useState<string>('');
  const [purpose, setPurpose] = useState<string>('');
  const [preferredProject, setPreferredProject] = useState('');
  const [assignedMemberId, setAssignedMemberId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (open && buyer) {
      const b = buyer as any;
      setCustomerName(b.customerName || b.fullName || '');
      setPhone(b.phone || '');
      setEmail(b.email || '');
      setLocality(b.locality || b.preferredLocality || '');
      setPropertyType(b.propertyType || '');
      setConfiguration(b.configuration || '');
      setMinBudget(b.minBudget ?? b.minBudgetINR ? String(b.minBudget ?? b.minBudgetINR) : '');
      setMaxBudget(b.maxBudget ?? b.maxBudgetINR ? String(b.maxBudget ?? b.maxBudgetINR) : '');
      setBuyingTimeline(b.buyingTimeline || b.timeline || '');
      setPurpose(b.purpose || '');
      setPreferredProject(b.preferredProject || '');
      setAssignedMemberId(b.assignedMemberId || '');
      setNotes(b.notes || '');
      setError('');
    }
  }, [open, buyer]);

  if (!buyer) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setError('Customer name is required.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      const member = profiles.find((p) => p.id === assignedMemberId);
      await onSave(buyer.id, {
        customerName: customerName.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        locality: locality.trim() || undefined,
        propertyType: (propertyType || undefined) as BuyerPropertyType | undefined,
        configuration: (configuration || undefined) as BuyerPropertyConfiguration | undefined,
        minBudget: minBudget ? Number(minBudget) : undefined,
        maxBudget: maxBudget ? Number(maxBudget) : undefined,
        buyingTimeline: (buyingTimeline || undefined) as BuyerBuyingTimeline | undefined,
        purpose: (purpose || undefined) as BuyerPurchasePurpose | undefined,
        preferredProject: preferredProject.trim() || undefined,
        assignedMemberId: assignedMemberId || undefined,
        assignedMemberName: member?.displayName || undefined,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update buyer record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit Buyer Record"
      description="Update buyer contact, budget, property preferences, or ownership."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {error && (
          <div className="p-3 text-xs bg-danger/10 border border-danger/20 text-danger rounded">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Customer Name" required>
            <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} required autoFocus />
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
          <FormField label="Phone">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </FormField>
          <FormField label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Preferred Locality">
            <Input value={locality} onChange={(e) => setLocality(e.target.value)} />
          </FormField>
          <FormField label="Preferred Project">
            <Input value={preferredProject} onChange={(e) => setPreferredProject(e.target.value)} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Property Type">
            <Select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value)}
              options={[
                { value: '', label: 'Select type' },
                ...Object.entries(BUYER_PROPERTY_TYPE_LABELS).map(([val, label]) => ({ value: val, label })),
              ]}
            />
          </FormField>
          <FormField label="Configuration">
            <Select
              value={configuration}
              onChange={(e) => setConfiguration(e.target.value)}
              options={[
                { value: '', label: 'Select configuration' },
                ...Object.entries(BUYER_CONFIGURATION_LABELS).map(([val, label]) => ({ value: val, label })),
              ]}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Min Budget (INR)">
            <Input type="number" value={minBudget} onChange={(e) => setMinBudget(e.target.value)} />
          </FormField>
          <FormField label="Max Budget (INR)">
            <Input type="number" value={maxBudget} onChange={(e) => setMaxBudget(e.target.value)} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormField label="Buying Timeline">
            <Select
              value={buyingTimeline}
              onChange={(e) => setBuyingTimeline(e.target.value)}
              options={[
                { value: '', label: 'Select timeline' },
                ...Object.entries(BUYER_TIMELINE_LABELS).map(([val, label]) => ({ value: val, label })),
              ]}
            />
          </FormField>
          <FormField label="Purchase Purpose">
            <Select
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              options={[
                { value: '', label: 'Select purpose' },
                ...Object.entries(BUYER_PURPOSE_LABELS).map(([val, label]) => ({ value: val, label })),
              ]}
            />
          </FormField>
        </div>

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
