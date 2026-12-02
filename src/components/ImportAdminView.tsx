import React, { useState } from 'react';
import { IMPORT_PROVIDERS, SEVEN_COLLECTIONS } from '../data/collectionsCatalogue';
import { useAuth } from '../contexts/AuthContext';
import {
  ApiServiceError,
  executeAdminImportApi,
  previewAdminImportApi,
} from '../services/api';
import {
  AuditLogEvent,
  CollectionCode,
  HadithOccurrence,
  ImportBatch,
  MasterHadith,
} from '../types';
import {
  ClayCard,
  ErrorState,
  PrimaryButton,
  SecondaryButton,
} from './ui/DesignSystem';

interface ImportAdminViewProps {
  hadiths: MasterHadith[];
  importBatches: ImportBatch[];
  auditLogs: AuditLogEvent[];
  onImportCompleted: (payload: {
    batch: ImportBatch;
    importedHadiths: MasterHadith[];
    createdOccurrences: HadithOccurrence[];
  }) => void;
  onNotify: (msg: string) => void;
}

const ADMIN_TEST_JSON_SAMPLE = JSON.stringify(
  [
    {
      externalId: 'muslim-1-iman',
      title: 'Islam, Iman, and Ihsan (Hadith Jibril)',
      banglaTitle: 'ইসলাম, ঈমান ও ইহসান (হাদীসে জিবরীল)',
      arabicMatn:
        'أَنْ تُؤْمِنَ بِاللَّهِ وَمَلَائِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ وَالْيَوْمِ الآخِرِ وَتُؤْمِنَ بِالْقَدَرِ خَيْرِهِ وَشَرِّهِ.',
      banglaTranslation:
        'ঈমান হলো: তুমি আল্লাহ, তাঁর ফেরেশতাগণ, তাঁর কিতাবসমূহ, তাঁর রাসূলগণ এবং শেষ দিবসের ওপর বিশ্বাস স্থাপন করবে এবং তাকদীরের ভালো-মন্দের ওপর ঈমান আনবে।',
      book: 'Kitab al-Iman',
      chapter: 'Explanation of Iman, Islam, and Ihsan',
      hadithNumber: '8',
      volumePage: 'Vol. 1, p. 36',
      narrator: 'Umar ibn al-Khattab (RA)',
      gradeLabel: 'Sahih',
      editionName: 'Dar Ihya al-Turath al-Arabi',
    },
  ],
  null,
  2
);

export const ImportAdminView: React.FC<ImportAdminViewProps> = ({
  hadiths,
  importBatches,
  auditLogs,
  onImportCompleted,
  onNotify,
}) => {
  const { isAdmin, isReviewer, getIdToken, signInWithGoogle, isSignedIn } = useAuth();
  const isAuthorized = isAdmin || isReviewer;

  const [collectionCode, setCollectionCode] = useState<CollectionCode>('MUSLIM');
  const [providerId, setProviderId] = useState<string>('provider-json-upload');
  const [format, setFormat] = useState<'json' | 'csv'>('json');
  const [payloadText, setPayloadText] = useState('');
  const [previewResult, setPreviewResult] = useState<{
    validCount: number;
    duplicateIds: string[];
    parseErrors: Array<{ rowIndex: number; externalId: string; reason: string }>;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isAuthorized) {
    return (
      <div className="pt-8 pb-12 max-w-2xl">
        <ErrorState
          title="Administrator or Reviewer Access Required"
          message="Seven-Collection dataset import administration, provider credentials, and batch audit logs are restricted to verified administrators and scholarly reviewers."
          actionLabel={!isSignedIn ? 'Sign in with Google' : undefined}
          onAction={!isSignedIn ? () => void signInWithGoogle() : undefined}
        />
      </div>
    );
  }

  const existingExternalIds = hadiths
    .filter((h) => h.collectionCode && h.id.includes('-IMP-'))
    .map((h) => `${h.collectionCode}:${h.id.split('-IMP-')[1] || h.id}`);

  const handlePreview = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Authentication token unavailable.');
      const res = await previewAdminImportApi(
        {
          collectionCode,
          providerId,
          format,
          payloadText,
          existingExternalIds,
        },
        token
      );
      setPreviewResult({
        validCount: res.validCount,
        duplicateIds: res.duplicateIds,
        parseErrors: res.parseErrors,
      });
      onNotify(
        `Previewed ${res.validCount} valid record(s), ${res.duplicateIds.length} duplicate(s), ${res.parseErrors.length} error(s).`
      );
    } catch (err) {
      setErrorMsg(err instanceof ApiServiceError ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExecute = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Authentication token unavailable.');
      const outcome = await executeAdminImportApi(
        {
          collectionCode,
          providerId,
          format,
          payloadText,
          existingExternalIds,
        },
        token
      );
      onImportCompleted(outcome);
      setPreviewResult(null);
      onNotify(
        `Batch ${outcome.batch.id}: imported ${outcome.batch.importedCount}, skipped ${outcome.batch.skippedDuplicates} duplicate(s).`
      );
    } catch (err) {
      setErrorMsg(err instanceof ApiServiceError ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pt-5 lg:pt-7 pb-10">
      <ClayCard className="p-6">
        <p className="text-[11px] font-bold uppercase tracking-wider text-primary mb-1">
          Administrator Ingestion Console · RBAC Protected
        </p>
        <h1 className="font-serif text-[26px] sm:text-[32px] font-bold text-ink-dark">
          Seven Collection Import Administration
        </h1>
        <p className="text-xs text-on-surface-variant mt-1">
          Manage rights-cleared dataset adapters across Kutub al-Sittah and Mishkat
          al-Masabih with idempotent validation and audit logging.
        </p>
      </ClayCard>

      {/* Candidate Providers Matrix */}
      <section aria-label="Import Providers">
        <h2 className="font-serif text-lg font-bold text-ink-dark mb-3">
          Import Adapters &amp; External Provider Clearance
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {IMPORT_PROVIDERS.map((p) => (
            <ClayCard key={p.id} className="p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-ink-dark">{p.name}</h3>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    p.licenceStatus === 'permitted'
                      ? 'bg-primary-fixed text-on-primary-fixed'
                      : 'bg-tertiary-fixed text-on-tertiary-fixed'
                  }`}
                >
                  {p.licenceStatus === 'permitted'
                    ? 'Permitted'
                    : p.licenceStatus === 'api_key_required'
                      ? 'API Key Required'
                      : 'Pending Licence Approval'}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant">{p.description}</p>
              <p className="text-[11px] text-primary font-medium">
                {p.attributionRequired}
              </p>
            </ClayCard>
          ))}
        </div>
      </section>

      {/* Import Runner */}
      <ClayCard raised className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-bold text-ink-dark">
            Run Idempotent Collection Batch Import
          </h2>
          <SecondaryButton
            size="sm"
            icon="data_object"
            onClick={() => {
              setCollectionCode('MUSLIM');
              setFormat('json');
              setProviderId('provider-json-upload');
              setPayloadText(ADMIN_TEST_JSON_SAMPLE);
            }}
          >
            Load Admin Sample JSON
          </SecondaryButton>
        </div>

        {errorMsg && <ErrorState title="Import Error" message={errorMsg} />}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              Target Collection
            </label>
            <select
              value={collectionCode}
              onChange={(e) => setCollectionCode(e.target.value as CollectionCode)}
              className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
            >
              {SEVEN_COLLECTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.englishName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              Adapter Provider
            </label>
            <select
              value={providerId}
              onChange={(e) => setProviderId(e.target.value)}
              className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
            >
              {IMPORT_PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              Dataset Format
            </label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'json' | 'csv')}
              className="w-full rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
            >
              <option value="json">Structured JSON Array</option>
              <option value="csv">UTF-8 CSV</option>
            </select>
          </div>
        </div>

        <textarea
          rows={8}
          value={payloadText}
          onChange={(e) => setPayloadText(e.target.value)}
          placeholder='Paste rights-cleared JSON array or CSV rows (externalId, title, arabicMatn, book, hadithNumber...)'
          className="w-full rounded-xl bg-surface-container-low p-3.5 font-mono text-xs text-ink-dark"
        />

        {previewResult && (
          <div className="rounded-xl bg-surface-container-low p-4 text-xs space-y-1.5">
            <p className="font-bold text-ink-dark">
              Validation Preview: {previewResult.validCount} valid row(s) ·{' '}
              {previewResult.duplicateIds.length} duplicate(s) ·{' '}
              {previewResult.parseErrors.length} schema error(s)
            </p>
            {previewResult.parseErrors.map((er) => (
              <p key={er.rowIndex} className="text-error">
                Row {er.rowIndex} ({er.externalId}): {er.reason}
              </p>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          <SecondaryButton
            size="sm"
            disabled={busy || !payloadText.trim()}
            onClick={() => void handlePreview()}
          >
            Preview &amp; Validate Schema
          </SecondaryButton>
          <PrimaryButton
            size="sm"
            icon="cloud_upload"
            disabled={busy || !payloadText.trim()}
            onClick={() => void handleExecute()}
          >
            Execute Idempotent Import
          </PrimaryButton>
        </div>
      </ClayCard>

      {/* Batch History & Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ClayCard className="p-5 space-y-3">
          <h2 className="font-serif text-base font-bold text-ink-dark">
            Import Batch History ({importBatches.length})
          </h2>
          {importBatches.length === 0 ? (
            <p className="text-xs text-on-surface-variant py-4 text-center">
              No import batches have been executed yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {importBatches.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl bg-surface-container-low p-3.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="font-mono text-primary">{b.collectionCode}</span>
                    <span>{b.status}</span>
                  </div>
                  <p className="text-on-surface-variant">
                    Imported: {b.importedCount} · Skipped duplicates: {b.skippedDuplicates} ·
                    Errors: {b.errorCount}
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    By {b.initiatedBy} · {b.createdAt}
                  </p>
                </div>
              ))}
            </div>
          )}
        </ClayCard>

        <ClayCard className="p-5 space-y-3">
          <h2 className="font-serif text-base font-bold text-ink-dark">
            Security &amp; Editorial Audit Log ({auditLogs.length})
          </h2>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-on-surface-variant py-4 text-center">
              No administrative audit events logged in this session yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {auditLogs.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl bg-surface-container-low p-3 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between font-bold text-ink-dark">
                    <span>{ev.action}</span>
                    <span className="font-mono text-[10px] text-primary">{ev.targetId}</span>
                  </div>
                  <p className="text-on-surface-variant">{ev.detail}</p>
                  <p className="text-[10px] text-on-surface-variant/80">
                    {ev.actorName} · {ev.createdAt}
                  </p>
                </div>
              ))}
            </div>
          )}
        </ClayCard>
      </div>
    </div>
  );
};
