import React, { useState, useEffect } from 'react';
import {
  CampaignItem,
  ContentPlatform,
  Profile,
  TaskPriority,
  UpdateCampaignDto,
} from '@corviin-hub/shared';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Lightbulb, Link2, Plus, Trash2, ExternalLink, Save } from 'lucide-react';
import { getReadablePlatform, getReadablePriority } from '../../campaignHelpers';

interface Stage1IdeaSectionProps {
  campaign: CampaignItem;
  profiles: Profile[];
  onSave: (dto: UpdateCampaignDto) => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  isSaving: boolean;
}

export function Stage1IdeaSection({
  campaign,
  profiles,
  onSave,
  onDirtyChange,
  isSaving,
}: Stage1IdeaSectionProps) {
  const [title, setTitle] = useState(campaign.title);
  const [workingTitle, setWorkingTitle] = useState(campaign.workingTitle || '');
  const [description, setDescription] = useState(campaign.description);
  const [objective, setObjective] = useState(campaign.objective || '');
  const [conceptSummary, setConceptSummary] = useState(campaign.conceptSummary || '');
  const [targetAudience, setTargetAudience] = useState(campaign.targetAudience || '');
  const [conceptNotes, setConceptNotes] = useState(campaign.conceptNotes || '');
  const [targetPlatformNotes, setTargetPlatformNotes] = useState(campaign.targetPlatformNotes || '');
  const [platform, setPlatform] = useState<ContentPlatform>(campaign.platform);
  const [priority, setPriority] = useState<TaskPriority>(campaign.priority);
  const [ownerId, setOwnerId] = useState(campaign.ownerId);
  const [targetPublishDate, setTargetPublishDate] = useState(
    campaign.targetPublishDate ? campaign.targetPublishDate.slice(0, 10) : '',
  );
  const [ideaReviewedBy, setIdeaReviewedBy] = useState(campaign.ideaReviewedBy || '');
  const [referenceLinks, setReferenceLinks] = useState<string[]>(campaign.referenceLinks || []);
  const [newRefLink, setNewRefLink] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    setTitle(campaign.title);
    setWorkingTitle(campaign.workingTitle || '');
    setDescription(campaign.description);
    setObjective(campaign.objective || '');
    setConceptSummary(campaign.conceptSummary || '');
    setTargetAudience(campaign.targetAudience || '');
    setConceptNotes(campaign.conceptNotes || '');
    setTargetPlatformNotes(campaign.targetPlatformNotes || '');
    setPlatform(campaign.platform);
    setPriority(campaign.priority);
    setOwnerId(campaign.ownerId);
    setTargetPublishDate(campaign.targetPublishDate ? campaign.targetPublishDate.slice(0, 10) : '');
    setIdeaReviewedBy(campaign.ideaReviewedBy || '');
    setReferenceLinks(campaign.referenceLinks || []);
    setIsDirty(false);
    onDirtyChange(false);
  }, [campaign.id, campaign.updatedAt]);

  const markDirty = () => {
    if (!isDirty) {
      setIsDirty(true);
      onDirtyChange(true);
    }
  };

  const handleAddLink = () => {
    const trimmed = newRefLink.trim();
    if (!trimmed) return;
    setReferenceLinks((prev) => [...prev, trimmed]);
    setNewRefLink('');
    markDirty();
  };

  const handleRemoveLink = (idx: number) => {
    setReferenceLinks((prev) => prev.filter((_, i) => i !== idx));
    markDirty();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    await onSave({
      title: title.trim(),
      workingTitle: workingTitle.trim() || undefined,
      description: description.trim(),
      objective: objective.trim() || undefined,
      conceptSummary: conceptSummary.trim() || undefined,
      targetAudience: targetAudience.trim() || undefined,
      conceptNotes: conceptNotes.trim() || undefined,
      targetPlatformNotes: targetPlatformNotes.trim() || undefined,
      platform,
      priority,
      ownerId,
      targetPublishDate: targetPublishDate
        ? new Date(targetPublishDate).toISOString()
        : campaign.targetPublishDate,
      ideaReviewedBy: ideaReviewedBy.trim() || undefined,
      referenceLinks,
    });
    setIsDirty(false);
    onDirtyChange(false);
  };

  const platformOptions = Object.values(ContentPlatform).map((p) => ({
    value: p,
    label: getReadablePlatform(p),
  }));

  const priorityOptions = Object.values(TaskPriority).map((p) => ({
    value: p,
    label: getReadablePriority(p),
  }));

  const memberOptions = profiles.map((p) => ({
    value: p.id,
    label: p.displayName,
  }));

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 min-w-0">
            <Lightbulb size={16} className="text-accent shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-ch-text-primary">
                Stage 1 — Initial Idea & Campaign Brief
              </h2>
              <p className="text-xs text-ch-text-secondary">
                Capture the core concept, brief, target audience, and reference inspirations.
              </p>
            </div>
          </div>
          <Button
            type="submit"
            size="sm"
            variant="primary"
            loading={isSaving}
            disabled={!title.trim() || !description.trim()}
            className="shrink-0"
          >
            <Save size={14} />
            <span>Save Idea</span>
          </Button>
        </CardHeader>

        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Campaign Title"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                markDirty();
              }}
              placeholder="Enter official campaign title"
            />
            <Input
              label="Working Title (Optional)"
              value={workingTitle}
              onChange={(e) => {
                setWorkingTitle(e.target.value);
                markDirty();
              }}
              placeholder="Draft internal nickname or working headline"
            />
          </div>

          <Textarea
            label="Short Description / Brief Summary"
            required
            rows={2}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              markDirty();
            }}
            placeholder="Summarize what this campaign is delivering and why"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Select
              label="Primary Platform"
              value={platform}
              options={platformOptions}
              onChange={(e) => {
                setPlatform(e.target.value as ContentPlatform);
                markDirty();
              }}
            />
            <Select
              label="Priority"
              value={priority}
              options={priorityOptions}
              onChange={(e) => {
                setPriority(e.target.value as TaskPriority);
                markDirty();
              }}
            />
            <Select
              label="Campaign Owner"
              value={ownerId}
              options={memberOptions.length > 0 ? memberOptions : [{ value: ownerId, label: ownerId }]}
              onChange={(e) => {
                setOwnerId(e.target.value);
                markDirty();
              }}
            />
            <Input
              label="Target Publish Date"
              type="date"
              value={targetPublishDate}
              onChange={(e) => {
                setTargetPublishDate(e.target.value);
                markDirty();
              }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Textarea
              label="Campaign Objective & Goal"
              rows={3}
              value={objective}
              onChange={(e) => {
                setObjective(e.target.value);
                markDirty();
              }}
              placeholder="e.g., Generate 30 inbound demos or position Corviin Hub for enterprise ops teams"
            />
            <Textarea
              label="Audience Snapshot"
              rows={3}
              value={targetAudience}
              onChange={(e) => {
                setTargetAudience(e.target.value);
                markDirty();
              }}
              placeholder="Who should watch or read this, and what problem are they trying to solve?"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Textarea
              label="Concept Summary & Angle"
              rows={3}
              value={conceptSummary}
              onChange={(e) => {
                setConceptSummary(e.target.value);
                markDirty();
              }}
              placeholder="Core story angle, hook hypothesis, or key value proposition"
            />
            <Textarea
              label="Core Idea Brainstorm & Platform Notes"
              rows={3}
              value={conceptNotes}
              onChange={(e) => {
                setConceptNotes(e.target.value);
                markDirty();
              }}
              placeholder="Visual mood, inspiration notes, key talking points to explore in Scripting"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Target Platform / Format Notes"
              value={targetPlatformNotes}
              onChange={(e) => {
                setTargetPlatformNotes(e.target.value);
                markDirty();
              }}
              placeholder="e.g., YouTube 16:9 6-min walkthrough + LinkedIn cutdown"
            />
            <Input
              label="Reviewer / Stakeholders"
              value={ideaReviewedBy}
              onChange={(e) => {
                setIdeaReviewedBy(e.target.value);
                markDirty();
              }}
              placeholder="Names or roles reviewing this concept"
            />
          </div>

          {/* Reference Links */}
          <div className="pt-2 border-t border-ch-border space-y-2.5">
            <label className="text-sm font-medium text-ch-text-primary flex items-center gap-1.5">
              <Link2 size={14} className="text-ch-text-muted" />
              <span>Reference & Inspiration Links</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1">
                <Input
                  value={newRefLink}
                  onChange={(e) => setNewRefLink(e.target.value)}
                  placeholder="https://example.com/reference-video-or-doc"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddLink();
                    }
                  }}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleAddLink}
                disabled={!newRefLink.trim()}
                className="min-h-[36px]"
              >
                <Plus size={14} />
                <span>Add Link</span>
              </Button>
            </div>

            {referenceLinks.length > 0 && (
              <ul className="space-y-1.5">
                {referenceLinks.map((url, idx) => (
                  <li
                    key={`${url}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-control border border-ch-border bg-surface-muted/40 text-xs"
                  >
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent hover:underline truncate flex items-center gap-1.5 min-w-0"
                    >
                      <ExternalLink size={12} className="shrink-0" />
                      <span className="truncate">{url}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRemoveLink(idx)}
                      className="p-1 text-ch-text-muted hover:text-danger rounded"
                      aria-label={`Remove reference link ${idx + 1}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardBody>
      </Card>
    </form>
  );
}

