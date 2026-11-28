import React, { useRef, useEffect } from 'react';
import { CampaignStage } from '@corviin-hub/shared';
import { Check, Lock, CircleDot } from 'lucide-react';
import { cn } from '@/lib/cn';
import { STAGE_SEQUENCE, STAGE_META_MAP, getStageIndex } from '../campaignHelpers';

interface CampaignStageStepperProps {
  currentStage: CampaignStage;
  selectedStage: CampaignStage;
  onStageSelect: (stage: CampaignStage) => void;
}

export function CampaignStageStepper({
  currentStage,
  selectedStage,
  onStageSelect,
}: CampaignStageStepperProps) {
  const activeStageIndex = getStageIndex(currentStage);
  const selectedButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (selectedButtonRef.current && typeof selectedButtonRef.current.scrollIntoView === 'function') {
      selectedButtonRef.current.scrollIntoView({
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [selectedStage]);

  return (
    <nav
      aria-label="Campaign stages"
      className="bg-surface border border-ch-border rounded-card p-2 sm:p-3"
    >
      {/* Mobile / Tablet: Horizontal Scrollable Compact Stage Selector (keeps active stage visible) */}
      <div className="flex md:grid md:grid-cols-5 gap-2 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
        {STAGE_SEQUENCE.map((stageKey, index) => {
          const meta = STAGE_META_MAP[stageKey];
          const isCompleted = index < activeStageIndex;
          const isCurrent = stageKey === currentStage;
          const isSelected = stageKey === selectedStage;
          const isUpcoming = index > activeStageIndex;

          return (
            <button
              key={stageKey}
              ref={isSelected ? selectedButtonRef : undefined}
              type="button"
              onClick={() => onStageSelect(stageKey)}
              aria-current={isSelected ? 'step' : undefined}
              className={cn(
                'relative flex items-center md:flex-col md:items-start gap-2.5 md:gap-1.5 px-3 py-2.5 rounded-control border text-left cursor-pointer shrink-0 md:shrink min-w-[165px] md:min-w-0 min-h-[48px]',
                'focus-visible:outline-2 focus-visible:outline-accent',
                isSelected
                  ? 'border-accent bg-surface-selected text-ch-text-primary'
                  : isCompleted
                    ? 'border-success/30 bg-success/5 text-ch-text-primary hover:bg-surface-muted'
                    : isCurrent
                      ? 'border-accent/50 bg-surface-muted text-ch-text-primary hover:bg-surface-selected/60'
                      : 'border-ch-border bg-surface text-ch-text-secondary hover:bg-surface-muted',
              )}
            >
              {/* Top Row: Step Number / State Badge */}
              <div className="flex items-center justify-between gap-2 w-auto md:w-full shrink-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border shrink-0',
                      isCompleted
                        ? 'bg-success text-white border-success'
                        : isCurrent || isSelected
                          ? 'bg-accent text-accent-foreground border-accent'
                          : 'bg-surface-muted text-ch-text-muted border-ch-border',
                    )}
                  >
                    {isCompleted ? <Check size={13} strokeWidth={2.5} /> : meta.stepNumber}
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-ch-text-muted hidden md:inline">
                    Stage {meta.stepNumber}
                  </span>
                </div>

                {/* State Indicator Pill */}
                <span className="hidden md:inline-flex items-center text-[10px] font-semibold">
                  {isCurrent && (
                    <span className="inline-flex items-center gap-1 text-accent">
                      <CircleDot size={11} />
                      Current
                    </span>
                  )}
                  {isCompleted && !isCurrent && (
                    <span className="text-success">Completed</span>
                  )}
                  {isUpcoming && !isCurrent && (
                    <span className="inline-flex items-center gap-0.5 text-ch-text-muted">
                      <Lock size={10} />
                      Upcoming
                    </span>
                  )}
                </span>
              </div>

              {/* Stage Label */}
              <div className="min-w-0">
                <p
                  className={cn(
                    'text-xs sm:text-sm leading-tight md:whitespace-normal whitespace-nowrap',
                    isSelected || isCurrent
                      ? 'font-bold text-ch-text-primary'
                      : isCompleted
                        ? 'font-semibold text-ch-text-primary'
                        : 'font-medium text-ch-text-secondary',
                  )}
                >
                  {meta.label}
                </p>
                <p className="text-[11px] text-ch-text-muted md:hidden">
                  {isCurrent ? 'Current stage' : isCompleted ? 'Completed' : 'Upcoming'}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
