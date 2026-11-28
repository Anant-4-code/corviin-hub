import React, { useState, useEffect } from 'react';
import { CampaignItem, CampaignStage } from '@corviin-hub/shared';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import { STAGE_META_MAP, getStageAdvanceCheck } from '../campaignHelpers';

interface AdvanceStageDialogProps {
  open: boolean;
  onClose: () => void;
  campaign: CampaignItem;
  targetStage: CampaignStage;
  onConfirm: (notes?: string) => Promise<void>;
  isLoading?: boolean;
}

export function AdvanceStageDialog({
  open,
  onClose,
  campaign,
  targetStage,
  onConfirm,
  isLoading = false,
}: AdvanceStageDialogProps) {
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open) setNotes('');
  }, [open, targetStage]);

  const currentMeta = STAGE_META_MAP[campaign.stage];
  const targetMeta = STAGE_META_MAP[targetStage];
  const check = getStageAdvanceCheck(campaign, targetStage);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!check.isReady) return;
    await onConfirm(notes.trim() || undefined);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Continue to Stage ${targetMeta.stepNumber}: ${targetMeta.label}`}
      description={`Moving from Stage ${currentMeta.stepNumber} (${currentMeta.label}) to Stage ${targetMeta.stepNumber} (${targetMeta.label}).`}
      size="sm"
    >
      <form onSubmit={handleConfirm} className="space-y-4">
        <div
          className={`p-3 rounded-card border flex items-start gap-2.5 text-xs ${
            check.isReady
              ? 'border-success/30 bg-success/10 text-ch-text-primary'
              : 'border-warning/40 bg-warning/10 text-ch-text-primary'
          }`}
        >
          {check.isReady ? (
            <CheckCircle2 size={16} className="text-success shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle size={16} className="text-warning shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <p className="font-semibold">
              {check.isReady ? 'Stage requirement satisfied' : 'Stage requirement pending'}
            </p>
            <p className="text-ch-text-secondary">
              {check.isReady ? check.requirementLabel : check.blockerReason}
            </p>
          </div>
        </div>

        <Textarea
          label="Transition Note (Optional)"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add handoff context for this stage transition"
        />

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-ch-border">
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={isLoading}
            disabled={!check.isReady}
          >
            <span>Continue to {targetMeta.label}</span>
            <ArrowRight size={14} />
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
