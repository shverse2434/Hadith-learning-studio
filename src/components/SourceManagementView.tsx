import React, { useState } from 'react';
import { SEVEN_COLLECTIONS } from '../data/collectionsCatalogue';
import { useAuth } from '../contexts/AuthContext';
import { ApiServiceError, createSourceApi } from '../services/api';
import { CollectionCode, LicenceStatus, SourceRecord } from '../types';
import {
  ClayCard,
  EmptyState,
  ErrorState,
  PrimaryButton,
  SecondaryButton,
} from './ui/DesignSystem';

interface SourceManagementViewProps {
  sources: SourceRecord[];
  onAddSource: (src: SourceRecord) => void;
  onToggleVerifySource: (id: string) => void;
  onArchiveSource: (id: string) => void;
  onNotify: (msg: string) => void;
}

const LICENCE_BADGES: Record<LicenceStatus, { label: string; cls: string }> = {
  verified_permitted: {
    label: 'Verified Permitted',
    cls: 'bg-primary-fixed text-on-primary-fixed',
  },
  attribution_required: {
    label: 'Attribution Required',
    cls: 'bg-secondary-container text-on-secondary-container',
  },
  restricted_internal: {
    label: 'Restricted Internal',
    cls: 'bg-tertiary-fixed text-on-tertiary-fixed',
  },
  pending_clearance: {
    label: 'Pending Clearance',
    cls: 'bg-error-container text-on-error-container',
  },
};

export const SourceManagementView: React.FC<SourceManagementViewProps> = ({
  sources,
  onAddSource,
  onToggleVerifySource,
  onArchiveSource,
  onNotify,
}) => {
  const { isSignedIn, isAdmin, isReviewer, getIdToken } = useAuth();
  const canModerate = isAdmin || isReviewer;

  const [collectionFilter, setCollectionFilter] = useState<string>('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const [sourceTitle, setSourceTitle] = useState('');
  const [sourceType, setSourceType] =
    useState<SourceRecord['sourceType']>('Classical Print Edition');
  const [collectionCode, setCollectionCode] = useState<CollectionCode | ''>('');
  const [publisher, setPublisher] = useState('');
  const [editor, setEditor] = useState('');
  const [editionName, setEditionName] = useState('');
  const [editionNumber, setEditionNumber] = useState('1');
  const [publicationYear, setPublicationYear] = useState('');
  const [language, setLanguage] = useState<SourceRecord['language']>('ar-bn');
  const [licenceType, setLicenceType] = useState('Classical Public Domain / Reference');
  const [licenceStatus, setLicenceStatus] =
    useState<LicenceStatus>('attribution_required');
  const [attributionRequirement, setAttributionRequirement] = useState('');
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = sources.filter((s) => {
    if (!showArchived && s.archived) return false;
    if (collectionFilter !== 'ALL' && s.collectionCode !== collectionFilter) return false;
    return true;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!sourceTitle.trim() || !publisher.trim() || !editionName.trim()) {
      setError('Source title, publisher, and edition name are required.');
      return;
    }

    setSaving(true);
    try {
      let created: SourceRecord;
      if (isSignedIn) {
        const token = await getIdToken();
        created = await createSourceApi(
          {
            sourceTitle: sourceTitle.trim(),
            sourceType,
            collectionCode: collectionCode || undefined,
            publisher: publisher.trim(),
            editor: editor.trim(),
            editionName: editionName.trim(),
            editionNumber: editionNumber.trim() || '1',
            publicationYear: publicationYear.trim(),
            language,
            licenceType: licenceType.trim(),
            licenceStatus,
            attributionRequirement: attributionRequirement.trim(),
            reviewerNotes: reviewerNotes.trim(),
          },
          token
        );
      } else {
        const now = new Date().toISOString();
        created = {
          id: `src-rec-${Date.now()}`,
          sourceTitle: sourceTitle.trim(),
          sourceType,
          collectionCode: collectionCode || undefined,
          publisher: publisher.trim(),
          editor: editor.trim(),
          editionName: editionName.trim(),
          editionNumber: editionNumber.trim() || '1',
          publicationYear: publicationYear.trim(),
          language,
          sourceUrl: '',
          licenceType: licenceType.trim(),
          licenceStatus,
          attributionRequirement: attributionRequirement.trim(),
          importProvider: 'Manual Registration',
          verificationStatus: 'Unverified',
          reviewerNotes: reviewerNotes.trim(),
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
      }
      onAddSource(created);
      setShowForm(false);
      setSourceTitle('');
      setPublisher('');
      setEditionName('');
      onNotify(`Registered source edition "${created.sourceTitle}".`);
    } catch (err) {
      setError(
        err instanceof ApiServiceError ? err.message : 'Unable to register source edition.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pt-5 lg:pt-7 pb-10">
      <ClayCard className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary mb-1">
              Provenance, Editions &amp; Rights Registry
            </p>
            <h1 className="font-serif text-[26px] sm:text-[32px] font-bold text-ink-dark">
              Source &amp; Edition Management
            </h1>
            <p className="text-xs text-on-surface-variant mt-1">
              Track print editions, Bangla translation publishers, licensing status, and
              attribution requirements across all 7 collections.
            </p>
          </div>
          <PrimaryButton
            size="md"
            icon={showForm ? 'close' : 'add'}
            onClick={() => setShowForm((v) => !v)}
          >
            {showForm ? 'Close Form' : 'Register Source / Edition'}
          </PrimaryButton>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4 border-t border-outline-variant/25">
          <div className="flex items-center gap-2">
            <select
              value={collectionFilter}
              onChange={(e) => setCollectionFilter(e.target.value)}
              className="rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-ink-dark"
            >
              <option value="ALL">All Collections ({sources.length})</option>
              {SEVEN_COLLECTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.englishName}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs text-on-surface-variant cursor-pointer">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="accent-primary"
              />
              <span>Show Archived</span>
            </label>
          </div>
        </div>
      </ClayCard>

      {showForm && (
        <ClayCard raised className="p-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <h2 className="font-serif text-lg font-bold text-ink-dark">
              Register New Source / Edition
            </h2>
            {error && <ErrorState title="Validation Error" message={error} />}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={sourceTitle}
                onChange={(e) => setSourceTitle(e.target.value)}
                placeholder="Source Title (e.g. Sunan Abi Dawud — Dar al-Risalah)"
                className="rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
              />
              <select
                value={sourceType}
                onChange={(e) =>
                  setSourceType(e.target.value as SourceRecord['sourceType'])
                }
                className="rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
              >
                <option value="Classical Print Edition">Classical Print Edition</option>
                <option value="Bangla Translation Edition">Bangla Translation Edition</option>
                <option value="Verified Digital Corpus">Verified Digital Corpus</option>
                <option value="Personal PDF Upload">Personal PDF Upload</option>
                <option value="Direct Scholarly Entry">Direct Scholarly Entry</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={collectionCode}
                onChange={(e) =>
                  setCollectionCode(e.target.value as CollectionCode | '')
                }
                className="rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
              >
                <option value="">Any / Independent</option>
                {SEVEN_COLLECTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.englishName}
                  </option>
                ))}
              </select>
              <input
                required
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
                placeholder="Publisher"
                className="rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
              />
              <input
                required
                value={editionName}
                onChange={(e) => setEditionName(e.target.value)}
                placeholder="Edition Name"
                className="rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                value={editor}
                onChange={(e) => setEditor(e.target.value)}
                placeholder="Editor / Muhaqqiq"
                className="rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
              />
              <input
                value={editionNumber}
                onChange={(e) => setEditionNumber(e.target.value)}
                placeholder="Edition #"
                className="rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
              />
              <input
                value={publicationYear}
                onChange={(e) => setPublicationYear(e.target.value)}
                placeholder="Year (e.g. 2009)"
                className="rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
              />
              <select
                value={language}
                onChange={(e) =>
                  setLanguage(e.target.value as SourceRecord['language'])
                }
                className="rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
              >
                <option value="ar-bn">Arabic + Bangla</option>
                <option value="ar">Arabic</option>
                <option value="bn">Bangla</option>
                <option value="en">English</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                value={licenceType}
                onChange={(e) => setLicenceType(e.target.value)}
                placeholder="Licence Type"
                className="rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
              />
              <select
                value={licenceStatus}
                onChange={(e) => setLicenceStatus(e.target.value as LicenceStatus)}
                className="rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
              >
                <option value="verified_permitted">Verified Permitted</option>
                <option value="attribution_required">Attribution Required</option>
                <option value="restricted_internal">Restricted Internal Only</option>
                <option value="pending_clearance">Pending Clearance</option>
              </select>
            </div>

            <input
              value={attributionRequirement}
              onChange={(e) => setAttributionRequirement(e.target.value)}
              placeholder="Attribution Requirement (citation instructions)"
              className="w-full rounded-xl bg-surface-container-low px-3.5 py-2.5 text-xs text-ink-dark"
            />
            <textarea
              rows={2}
              value={reviewerNotes}
              onChange={(e) => setReviewerNotes(e.target.value)}
              placeholder="Editorial & verification notes..."
              className="w-full rounded-xl bg-surface-container-low p-3 text-xs text-ink-dark"
            />

            <div className="flex justify-end gap-2">
              <SecondaryButton size="sm" onClick={() => setShowForm(false)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" size="sm" disabled={saving} icon="save">
                {saving ? 'Saving…' : 'Save Source Edition'}
              </PrimaryButton>
            </div>
          </form>
        </ClayCard>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon="source"
          title="No Sources Match Filter"
          description="Register a new Hadith print edition, Bangla translation, or verified digital corpus source."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((src) => {
            const lic = LICENCE_BADGES[src.licenceStatus];
            return (
              <ClayCard key={src.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${lic.cls}`}>
                      {lic.label}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        src.verificationStatus === 'Verified'
                          ? 'bg-primary-fixed text-on-primary-fixed'
                          : 'bg-tertiary-fixed text-on-tertiary-fixed'
                      }`}
                    >
                      {src.verificationStatus}
                    </span>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                      {src.sourceType} {src.collectionCode ? `· ${src.collectionCode}` : ''}
                    </p>
                    <h2 className="text-base font-bold text-ink-dark mt-0.5">
                      {src.sourceTitle}
                    </h2>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      {src.publisher} · {src.editionName}
                      {src.publicationYear ? ` (${src.publicationYear})` : ''}
                    </p>
                  </div>

                  {src.attributionRequirement && (
                    <p className="text-xs text-on-surface-variant bg-surface-container-low/75 rounded-lg p-2.5">
                      <strong className="text-ink-dark">Attribution:</strong>{' '}
                      {src.attributionRequirement}
                    </p>
                  )}

                  {src.reviewerNotes && (
                    <p className="text-[11px] text-on-surface-variant">{src.reviewerNotes}</p>
                  )}
                </div>

                {canModerate && (
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/25">
                    <SecondaryButton size="sm" onClick={() => onArchiveSource(src.id)}>
                      {src.archived ? 'Restore' : 'Archive'}
                    </SecondaryButton>
                    <PrimaryButton size="sm" onClick={() => onToggleVerifySource(src.id)}>
                      {src.verificationStatus === 'Verified' ? 'Mark Unverified' : 'Verify Source'}
                    </PrimaryButton>
                  </div>
                )}
              </ClayCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
