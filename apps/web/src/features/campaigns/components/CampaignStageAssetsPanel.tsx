import React, { useState } from 'react';
import {
  AssetCategory,
  AssetItem,
  CampaignAssetCategory,
  CampaignAssetLink,
  CampaignItem,
  CampaignStage,
  LinkCampaignAssetDto,
} from '@corviin-hub/shared';
import { useQuery } from '@tanstack/react-query';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Dialog, ConfirmDialog } from '@/components/ui/Dialog';
import { FileUploader } from '@/components/ui/FileUploader';
import { useToast } from '@/components/ui/Toast';
import { queryKeys } from '@/lib/queryKeys';
import {
  directUpload,
  fetchAssets,
} from '@/services/assets';
import {
  Paperclip,
  Upload,
  FolderOpen,
  Link2,
  ExternalLink,
  CheckCircle2,
  Unlink,
  FileText,
  Film,
  Image as ImageIcon,
  Music,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  ASSET_CATEGORY_LABELS,
  STAGE_ASSET_CATEGORIES,
  STAGE_META_MAP,
  formatShortDate,
} from '../campaignHelpers';

interface CampaignStageAssetsPanelProps {
  campaign: CampaignItem;
  viewedStage: CampaignStage;
  workspaceId: string;
  currentActorId: string;
  currentActorName: string;
  onLinkAsset: (dto: LinkCampaignAssetDto) => Promise<void>;
  onUnlinkAsset: (linkId: string) => Promise<void>;
  isBusy?: boolean;
}

function mapCampaignCategoryToAssetCategory(
  cat: CampaignAssetCategory,
): AssetCategory {
  return (AssetCategory[cat] as AssetCategory) || AssetCategory.OTHER;
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'External link';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getAssetIcon(mimeType: string) {
  if (mimeType.startsWith('video/')) return <Film size={15} className="text-warning shrink-0" />;
  if (mimeType.startsWith('image/')) return <ImageIcon size={15} className="text-info shrink-0" />;
  if (mimeType.startsWith('audio/')) return <Music size={15} className="text-accent shrink-0" />;
  return <FileText size={15} className="text-accent shrink-0" />;
}

export function CampaignStageAssetsPanel({
  campaign,
  viewedStage,
  workspaceId,
  currentActorId,
  currentActorName,
  onLinkAsset,
  onUnlinkAsset,
  isBusy = false,
}: CampaignStageAssetsPanelProps) {
  const { addToast } = useToast();
  const [scope, setScope] = useState<'stage' | 'all'>('stage');
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [libraryDialogOpen, setLibraryDialogOpen] = useState(false);
  const [urlDialogOpen, setUrlDialogOpen] = useState(false);
  const [unlinkTarget, setUnlinkTarget] = useState<CampaignAssetLink | null>(null);

  const stageMeta = STAGE_META_MAP[viewedStage];
  const recommendedCategories = STAGE_ASSET_CATEGORIES[viewedStage];
  const [selectedCategory, setSelectedCategory] = useState<CampaignAssetCategory>(
    recommendedCategories[0] || 'OTHER',
  );
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [customTitle, setCustomTitle] = useState('');
  const [markAsFinal, setMarkAsFinal] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // External link state
  const [externalTitle, setExternalTitle] = useState('');
  const [externalUrl, setExternalUrl] = useState('');

  // Global asset library picker search
  const [librarySearch, setLibrarySearch] = useState('');

  const { data: libraryAssetsData, isLoading: libraryLoading } = useQuery({
    queryKey: [...queryKeys.assets.all(workspaceId), 'picker', librarySearch],
    queryFn: () => fetchAssets(workspaceId, { search: librarySearch || undefined, pageSize: 25 }),
    enabled: libraryDialogOpen && Boolean(workspaceId),
  });

  const allAssets = campaign.assetLinks || [];
  const stageAssets = allAssets.filter(
    (a) => a.stage === viewedStage || recommendedCategories.includes(a.category),
  );
  const visibleAssets = scope === 'stage' ? stageAssets : allAssets;

  const openUploadModal = () => {
    setSelectedCategory(recommendedCategories[0] || 'OTHER');
    setSelectedFiles([]);
    setCustomTitle('');
    setMarkAsFinal(false);
    setUploadDialogOpen(true);
  };

  const handleRealFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) return;

    setIsUploading(true);
    try {
      for (const file of selectedFiles) {
        const title = customTitle.trim() || file.name.replace(/\.[^/.]+$/, '');
        const uploaded = await directUpload(workspaceId, {
          title,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          category: mapCampaignCategoryToAssetCategory(selectedCategory),
          relatedType: 'campaign',
          relatedId: campaign.id,
          relatedTitle: campaign.title,
          stage: viewedStage,
          uploaderId: currentActorId,
          uploaderName: currentActorName,
        });

        await onLinkAsset({
          assetId: uploaded.id,
          title: uploaded.title,
          fileName: uploaded.originalFileName || file.name,
          fileSize: uploaded.sizeBytes || file.size,
          mimeType: uploaded.mimeType || file.type || 'application/octet-stream',
          category: selectedCategory,
          stage: viewedStage,
          url: uploaded.downloadUrl || uploaded.previewUrl || `#asset-${uploaded.id}`,
          uploadedBy: currentActorId,
          uploadedByName: currentActorName,
          isFinalApproved:
            markAsFinal || selectedCategory === 'FINAL_APPROVED',
        });
      }

      addToast({
        type: 'success',
        message: `${selectedFiles.length} file${selectedFiles.length > 1 ? 's' : ''} uploaded to Assets & linked to this campaign.`,
      });
      setUploadDialogOpen(false);
    } catch {
      addToast({
        type: 'error',
        message: 'Upload failed. Please verify connection and retry.',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleAttachExistingAsset = async (asset: AssetItem) => {
    await onLinkAsset({
      assetId: asset.id,
      title: asset.title,
      fileName: asset.originalFileName,
      fileSize: asset.sizeBytes,
      mimeType: asset.mimeType,
      category: recommendedCategories[0] || 'OTHER',
      stage: viewedStage,
      url: asset.downloadUrl || asset.previewUrl || `#asset-${asset.id}`,
      uploadedBy: asset.uploaderId || currentActorId,
      uploadedByName: asset.uploaderName || currentActorName,
      isFinalApproved: false,
    });
    setLibraryDialogOpen(false);
    addToast({ type: 'success', message: `Attached "${asset.title}" from Assets library.` });
  };

  const handleAttachExternalLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!externalTitle.trim() || !externalUrl.trim()) return;
    await onLinkAsset({
      title: externalTitle.trim(),
      fileName: externalTitle.trim(),
      fileSize: 0,
      mimeType: 'text/url',
      category: selectedCategory,
      stage: viewedStage,
      url: externalUrl.trim(),
      uploadedBy: currentActorId,
      uploadedByName: currentActorName,
      isFinalApproved: markAsFinal || selectedCategory === 'FINAL_APPROVED',
    });
    setExternalTitle('');
    setExternalUrl('');
    setUrlDialogOpen(false);
    addToast({ type: 'success', message: 'External file link attached.' });
  };

  const categoryOptions = (Object.keys(ASSET_CATEGORY_LABELS) as CampaignAssetCategory[]).map(
    (cat) => ({
      value: cat,
      label: ASSET_CATEGORY_LABELS[cat],
    }),
  );

  return (
    <Card>
      <CardHeader className="flex-wrap">
        <div className="flex items-center gap-2">
          <Paperclip size={16} className="text-accent shrink-0" />
          <div>
            <h2 className="text-sm font-bold text-ch-text-primary">
              Campaign Files & Media Assets
            </h2>
            <p className="text-xs text-ch-text-secondary">
              Files uploaded here are automatically stored in the workspace Assets & Storage library.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-control border border-ch-border overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => setScope('stage')}
              className={cn(
                'px-2.5 py-1.5 font-medium',
                scope === 'stage'
                  ? 'bg-accent text-accent-foreground'
                  : 'bg-surface text-ch-text-secondary hover:bg-surface-muted',
              )}
            >
              Stage {stageMeta.stepNumber} ({stageAssets.length})
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={cn(
                'px-2.5 py-1.5 font-medium border-l border-ch-border',
                scope === 'all'
                  ? 'bg-accent text-accent-foreground'
                  : 'bg-surface text-ch-text-secondary hover:bg-surface-muted',
              )}
            >
              All Files ({allAssets.length})
            </button>
          </div>

          <Button type="button" size="sm" variant="primary" onClick={openUploadModal}>
            <Upload size={14} />
            <span>Upload File</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setLibraryDialogOpen(true)}
          >
            <FolderOpen size={14} />
            <span>From Library</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setSelectedCategory(recommendedCategories[0] || 'OTHER');
              setUrlDialogOpen(true);
            }}
          >
            <Link2 size={14} />
            <span>Add URL</span>
          </Button>
        </div>
      </CardHeader>

      <CardBody>
        {visibleAssets.length === 0 ? (
          <div className="p-6 rounded-card border border-dashed border-ch-border text-center text-xs text-ch-text-muted space-y-1">
            <Paperclip size={18} className="mx-auto opacity-60" />
            <p className="font-medium text-ch-text-secondary">
              {scope === 'stage'
                ? `No files uploaded for Stage ${stageMeta.stepNumber}: ${stageMeta.label} yet.`
                : 'No files linked to this campaign yet.'}
            </p>
            <p>Upload raw footage, scripts, graphics, or final exports using the buttons above.</p>
          </div>
        ) : (
          <div className="divide-y divide-ch-border border border-ch-border rounded-card overflow-hidden">
            {visibleAssets.map((link) => (
              <div
                key={link.id}
                className="p-3 bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <div className="p-2 rounded bg-surface-muted border border-ch-border shrink-0">
                    {getAssetIcon(link.mimeType)}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-semibold text-ch-text-primary break-words">
                        {link.title}
                      </span>
                      <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-surface-muted border border-ch-border text-ch-text-secondary">
                        {ASSET_CATEGORY_LABELS[link.category] || link.category}
                      </span>
                      {(link.isFinalApproved || link.category === 'FINAL_APPROVED') && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-success/10 text-success border border-success/20">
                          <CheckCircle2 size={10} />
                          Final Approved
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-ch-text-secondary truncate">
                      {link.fileName} • {formatFileSize(link.fileSize)} • {link.uploadedByName} •{' '}
                      {formatShortDate(link.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {link.url && !link.url.startsWith('#') && (
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-control border border-ch-border bg-surface text-xs font-medium text-ch-text-primary hover:bg-surface-muted"
                    >
                      <ExternalLink size={12} />
                      <span>Open</span>
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setUnlinkTarget(link)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-control border border-ch-border bg-surface text-xs font-medium text-ch-text-secondary hover:text-danger hover:bg-danger/10"
                    title="Unlink from campaign (keeps file in global Assets library)"
                  >
                    <Unlink size={12} />
                    <span>Unlink</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardBody>

      {/* Upload File Dialog */}
      <Dialog
        open={uploadDialogOpen}
        onClose={() => setUploadDialogOpen(false)}
        title={`Upload File for Stage ${stageMeta.stepNumber}: ${stageMeta.label}`}
        description="Files uploaded here are saved in Assets & Storage and automatically linked to this campaign stage."
        size="md"
      >
        <form onSubmit={handleRealFileUpload} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Campaign File Category"
              value={selectedCategory}
              options={categoryOptions}
              onChange={(e) => setSelectedCategory(e.target.value as CampaignAssetCategory)}
            />
            <Input
              label="Title Override (Optional)"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Defaults to original filename"
            />
          </div>

          <FileUploader
            multiple
            accept="image/*,video/*,audio/*,application/pdf,.doc,.docx,.txt,.csv,.zip"
            maxSizeMb={100}
            destinationLabel="Files upload to the workspace Assets library and auto-link to this campaign stage."
            onFilesSelected={(added) => setSelectedFiles((prev) => [...prev, ...added])}
          />

          {(viewedStage === CampaignStage.EDITING_FINAL ||
            selectedCategory === 'FINAL_APPROVED') && (
            <label className="flex items-center gap-2 text-xs text-ch-text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={markAsFinal || selectedCategory === 'FINAL_APPROVED'}
                onChange={(e) => setMarkAsFinal(e.target.checked)}
              />
              <span>Mark this upload as Final Approved deliverable</span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-ch-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setUploadDialogOpen(false)}
              disabled={isUploading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isUploading}
              disabled={selectedFiles.length === 0}
            >
              <Upload size={14} />
              <span>Upload & Link ({selectedFiles.length})</span>
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Attach Existing Library Asset Dialog */}
      <Dialog
        open={libraryDialogOpen}
        onClose={() => setLibraryDialogOpen(false)}
        title="Attach Existing Workspace Asset"
        description="Link a file already stored in Assets & Storage without uploading a duplicate."
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Search Workspace Assets"
            value={librarySearch}
            onChange={(e) => setLibrarySearch(e.target.value)}
            placeholder="Filter by title or filename..."
          />

          {libraryLoading ? (
            <p className="text-xs text-ch-text-muted py-4 text-center">Loading assets...</p>
          ) : !libraryAssetsData?.items?.length ? (
            <p className="text-xs text-ch-text-muted py-4 text-center">
              No matching assets found in this workspace.
            </p>
          ) : (
            <div className="divide-y divide-ch-border border border-ch-border rounded-card max-h-72 overflow-y-auto">
              {libraryAssetsData.items.map((asset) => (
                <div
                  key={asset.id}
                  className="p-3 flex items-center justify-between gap-2 bg-surface hover:bg-surface-muted/40"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ch-text-primary truncate">
                      {asset.title}
                    </p>
                    <p className="text-[11px] text-ch-text-secondary truncate">
                      {asset.originalFileName} • {formatFileSize(asset.sizeBytes)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => handleAttachExistingAsset(asset)}
                  >
                    Attach
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Dialog>

      {/* External Link Dialog */}
      <Dialog
        open={urlDialogOpen}
        onClose={() => setUrlDialogOpen(false)}
        title="Attach External Resource Link"
        description="Link a Google Drive, Figma, Frame.io, or cloud video URL to this stage."
        size="sm"
      >
        <form onSubmit={handleAttachExternalLink} className="space-y-4">
          <Select
            label="Category"
            value={selectedCategory}
            options={categoryOptions}
            onChange={(e) => setSelectedCategory(e.target.value as CampaignAssetCategory)}
          />
          <Input
            label="Link Title"
            required
            value={externalTitle}
            onChange={(e) => setExternalTitle(e.target.value)}
            placeholder="e.g., Raw Camera Footage Folder (Drive)"
          />
          <Input
            label="URL"
            required
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            placeholder="https://..."
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setUrlDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={!externalTitle.trim() || !externalUrl.trim()}
            >
              Attach Link
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Unlink Confirmation */}
      <ConfirmDialog
        open={Boolean(unlinkTarget)}
        onClose={() => setUnlinkTarget(null)}
        onConfirm={async () => {
          if (!unlinkTarget) return;
          await onUnlinkAsset(unlinkTarget.id);
          setUnlinkTarget(null);
        }}
        title="Unlink Asset from Campaign"
        description={
          unlinkTarget
            ? `Unlink "${unlinkTarget.title}" from this campaign? The file itself will stay available in the workspace Assets & Storage library.`
            : ''
        }
        confirmLabel="Unlink File"
        danger
      />
    </Card>
  );
}
