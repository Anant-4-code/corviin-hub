import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Building2, Check, RefreshCw } from 'lucide-react';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { useAppStore } from '@/lib/store';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/cn';

export function WorkspaceSwitcher() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { data: workspaces, isLoading, isError, refetch } = useWorkspaces();
  const { selectedWorkspaceId, setSelectedWorkspaceId } = useAppStore();
  const queryClient = useQueryClient();

  const activeWorkspace = workspaces?.find((w) => w.id === selectedWorkspaceId);

  // Auto-initialize workspace if not selected or current selection is invalid
  useEffect(() => {
    if (workspaces && workspaces.length > 0) {
      if (!selectedWorkspaceId || !workspaces.some((w) => w.id === selectedWorkspaceId)) {
        setSelectedWorkspaceId(workspaces[0].id);
      }
    }
  }, [workspaces, selectedWorkspaceId, setSelectedWorkspaceId]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  async function handleSelect(id: string) {
    if (id !== selectedWorkspaceId) {
      setSelectedWorkspaceId(id);
      // Synchronously invalidate and refetch all workspace-scoped queries
      await queryClient.invalidateQueries();
      queryClient.refetchQueries();
    }
    setOpen(false);
  }

  return (
    <div ref={ref} className="relative shrink min-w-[100px] xs:min-w-[130px] sm:min-w-[165px] md:min-w-[185px] max-w-[210px]">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={cn(
          'w-full flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1.5 rounded-control text-xs sm:text-sm font-medium',
          'bg-surface-muted/90 dark:bg-surface border border-ch-border-strong hover:bg-surface dark:hover:bg-surface-muted',
          'text-ch-text-primary transition-none shadow-xs min-h-[32px] sm:min-h-[36px]',
        )}
        aria-label="Switch workspace"
        aria-expanded={open}
      >
        <Building2 size={15} className="text-blue-600 dark:text-accent shrink-0" />
        <span className="truncate font-semibold text-xs flex-1 text-left text-ch-text-primary">
          {isLoading
            ? 'Loading…'
            : activeWorkspace?.name || 'Select workspace'}
        </span>
        <ChevronDown size={13} className="shrink-0 text-ch-text-secondary ml-0.5" />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 w-64 bg-surface-elevated border border-ch-border-strong rounded-lg shadow-xl z-50 py-1 divide-y divide-ch-border/50">
          <div className="px-3 py-1.5 text-[10px] font-semibold tracking-wider uppercase text-ch-text-muted bg-surface-muted/50">
            Workspaces
          </div>
          <div className="py-1">
            {isLoading ? (
              <div className="px-3 py-2 flex items-center gap-2 text-xs text-ch-text-muted">
                <RefreshCw size={12} className="animate-spin text-accent" />
                <span>Loading workspaces…</span>
              </div>
            ) : isError || !workspaces || workspaces.length === 0 ? (
              <div className="p-3 text-xs space-y-2">
                <p className="text-ch-text-secondary">Could not load workspaces.</p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="w-full py-1.5 px-2 rounded-control bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  Retry connection
                </button>
              </div>
            ) : (
              workspaces.map((ws) => {
                const isSelected = ws.id === selectedWorkspaceId;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => handleSelect(ws.id)}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-3 py-2 text-xs text-left transition-none',
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                        : 'text-ch-text-primary hover:bg-surface-muted',
                    )}
                  >
                    <Building2
                      size={14}
                      className={isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-ch-text-muted'}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="truncate">{ws.name}</div>
                      <div className="text-[10px] text-ch-text-muted capitalize">{ws.slug}</div>
                    </div>
                    {isSelected && (
                      <Check size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

