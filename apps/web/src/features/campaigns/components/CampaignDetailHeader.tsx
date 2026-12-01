import React, { useState, useRef, useEffect } from 'react';
import {
  CampaignItem,
  CampaignStage,
  CampaignSaveStatus,
  ContentStatus,
} from '@corviin-hub/shared';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { PriorityIndicator } from '@/components/ui/PriorityIndicator';
import { Button } from '@/components/ui/Button';
import {
  Calendar,
  User,
  ArrowRight,
  Archive,
  Trash2,
  MoreHorizontal,
  CheckCircle2,
  AlertCircle,
  Clock,
  Check,
  Briefcase,
  Edit2,
} from 'lucide-react';
import {
  STAGE_META_MAP,
  formatShortDate,
  getReadablePlatform,
  getReadableStatus,
} from '../campaignHelpers';

interface CampaignDetailHeaderProps {
  campaign: CampaignItem;
  ownerName: string;
  workspaceName?: string;
  saveStatus: CampaignSaveStatus;
  onAdvanceStageClick: (targetStage: CampaignStage) => void;
  onMarkCompletedClick?: () => void;
  onEditClick?: () => void;
  onArchiveClick: () => void;
  onDeleteClick: () => void;
  isBusy?: boolean;
}

export function CampaignDetailHeader({
  campaign,
  ownerName,
  workspaceName,
  saveStatus,
  onAdvanceStageClick,
  onMarkCompletedClick,
  onEditClick,
  onArchiveClick,
  onDeleteClick,
  isBusy = false,
}: CampaignDetailHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const stageMeta = STAGE_META_MAP[campaign.stage];
  const readableStatus = getReadableStatus(campaign);
  const isArchived = campaign.status === ContentStatus.CANCELLED;
  const isCompleted =
    campaign.stage === CampaignStage.POSTING_COMPLETION &&
    (campaign.status === ContentStatus.PUBLISHED || Boolean(campaign.completionDate));
  const isOverdue =
    Boolean(campaign.targetPublishDate) &&
    new Date(campaign.targetPublishDate) < new Date() &&
    !isCompleted &&
    !isArchived;

  const renderSavePill = () => {
    switch (saveStatus) {
      case 'saving':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border border-ch-border bg-surface-muted text-ch-text-secondary">
            <Clock size={11} />
            Saving...
          </span>
        );
      case 'unsaved':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border border-warning/30 bg-warning/10 text-warning">
            <AlertCircle size={11} />
            Unsaved changes
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border border-danger/30 bg-danger/10 text-danger">
            <AlertCircle size={11} />
            Save failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border border-ch-border bg-surface-muted text-ch-text-secondary">
            <Check size={11} className="text-success" />
            Saved
          </span>
        );
    }
  };

  return (
    <header className="bg-surface border border-ch-border rounded-card p-4 sm:p-5 space-y-4">
      {/* Row 1: Breadcrumb + Save State */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Breadcrumbs
          items={[
            { label: 'Campaigns', href: '/app/campaigns' },
            { label: campaign.title },
          ]}
        />
        <div className="flex items-center gap-2">
          {renderSavePill()}
        </div>
      </div>

      {/* Row 2: Title / Badges / Actions */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2.5">
          {/* Status + Platform + Priority + Stage Tag */}
          <div className="flex items-center flex-wrap gap-2">
            <StatusBadge type={readableStatus.badgeType} label={readableStatus.label} />
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border border-ch-border bg-surface-muted text-ch-text-primary">
              Stage {stageMeta.stepNumber}: {stageMeta.label}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border border-ch-border bg-surface text-ch-text-secondary">
              {getReadablePlatform(campaign.platform)}
            </span>
            {workspaceName && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border border-ch-border bg-surface-muted text-ch-text-secondary">
                <Briefcase size={11} />
                {workspaceName}
              </span>
            )}
            <PriorityIndicator priority={campaign.priority} />
          </div>

          {/* Campaign Title */}
          <h1 className="text-xl sm:text-2xl font-bold text-ch-text-primary tracking-tight leading-snug break-words">
            {campaign.title}
          </h1>

          {/* Short Description */}
          {campaign.description && (
            <p className="text-sm text-ch-text-secondary leading-relaxed max-w-3xl break-words">
              {campaign.description}
            </p>
          )}

          {/* Owner & Target Date Metadata */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5 text-xs text-ch-text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <User size={13} className="text-ch-text-muted shrink-0" />
              <span>Owner:</span>
              <strong className="font-semibold text-ch-text-primary">{ownerName}</strong>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 ${
                isOverdue ? 'text-danger font-semibold' : ''
              }`}
            >
              <Calendar size={13} className="shrink-0 opacity-80" />
              <span>Target Publish:</span>
              <strong className="font-semibold text-ch-text-primary">
                {formatShortDate(campaign.targetPublishDate)}
              </strong>
              {isOverdue && <span>(Overdue)</span>}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {onEditClick && (
            <Button
              size="md"
              variant="secondary"
              disabled={isBusy}
              onClick={onEditClick}
              className="min-h-[42px]"
            >
              <Edit2 size={14} />
              <span>Edit</span>
            </Button>
          )}
          {!isArchived && stageMeta.nextStage && stageMeta.nextCtaLabel && (
            <Button
              size="md"
              variant="primary"
              disabled={isBusy}
              onClick={() => onAdvanceStageClick(stageMeta.nextStage!)}
              className="w-full sm:w-auto min-h-[42px]"
            >
              <span>{stageMeta.nextCtaLabel}</span>
              <ArrowRight size={15} />
            </Button>
          )}

          {!isArchived &&
            campaign.stage === CampaignStage.POSTING_COMPLETION &&
            !isCompleted &&
            onMarkCompletedClick && (
              <Button
                size="md"
                variant="primary"
                disabled={isBusy}
                onClick={onMarkCompletedClick}
                className="w-full sm:w-auto min-h-[42px]"
              >
                <CheckCircle2 size={15} />
                <span>Mark Campaign Completed</span>
              </Button>
            )}

          {isCompleted && (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-control border border-success/30 bg-success/10 text-success text-xs font-semibold">
              <CheckCircle2 size={14} />
              Campaign Completed
            </span>
          )}

          {/* Overflow actions menu */}
          <div ref={menuRef} className="relative">
            <Button
              size="md"
              variant="secondary"
              aria-label="More campaign actions"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="min-h-[42px] px-3"
            >
              <MoreHorizontal size={16} />
            </Button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-48 bg-surface border border-ch-border rounded-card shadow-lg z-30 py-1"
              >
                {!isArchived && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onArchiveClick();
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-medium text-ch-text-primary hover:bg-surface-muted flex items-center gap-2"
                  >
                    <Archive size={14} className="text-ch-text-secondary" />
                    Archive Campaign
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onDeleteClick();
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-danger hover:bg-danger/10 flex items-center gap-2"
                >
                  <Trash2 size={14} />
                  Delete Campaign
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Overall Progress Bar */}
      <div className="pt-2 border-t border-ch-border space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-ch-text-secondary">
            Overall Campaign Progress
          </span>
          <span className="font-semibold text-ch-text-primary">
            {Math.min(100, Math.max(0, Math.round(campaign.progressPercent)))}%
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-surface-muted border border-ch-border overflow-hidden">
          <div
            className={`h-full ${isCompleted ? 'bg-success' : 'bg-accent'}`}
            style={{ width: `${Math.min(100, Math.max(0, campaign.progressPercent))}%` }}
          />
        </div>
      </div>
    </header>
  );
}

