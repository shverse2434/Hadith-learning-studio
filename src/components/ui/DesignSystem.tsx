import React from 'react';
import {
  ContentProvenance,
  HadithSource,
  ResourceStatus,
  ResourceType,
  ReviewStatus,
} from '../../types';

/* 1. GLASS & CLAY SURFACES */
interface SurfaceProps {
  children: React.ReactNode;
  className?: string;
}

export const GlassPanel: React.FC<SurfaceProps> = ({ children, className = '' }) => (
  <div className={`glass-panel rounded-xl ${className}`}>{children}</div>
);

export const ClayCard: React.FC<
  SurfaceProps & { raised?: boolean; onClick?: () => void }
> = ({ children, className = '', raised = false, onClick }) => (
  <div
    onClick={onClick}
    className={`${raised ? 'clay-card-raised' : 'clay-card'} rounded-xl ${className}`}
  >
    {children}
  </div>
);

/* 2. BUTTONS */
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'px-3 py-1.5 text-xs gap-1.5',
  md: 'px-4 py-2.5 text-sm gap-2',
  lg: 'px-6 py-3 text-sm gap-2',
};

export const PrimaryButton: React.FC<ButtonProps> = ({
  size = 'md',
  icon,
  children,
  className = '',
  disabled,
  ...rest
}) => (
  <button
    type="button"
    disabled={disabled}
    className={`inline-flex items-center justify-center rounded-xl font-semibold clay-button-primary transition-all whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${SIZE_CLASSES[size]} ${className}`}
    {...rest}
  >
    {icon && <span className="material-symbols-outlined text-[18px]">{icon}</span>}
    <span>{children}</span>
  </button>
);

export const SecondaryButton: React.FC<ButtonProps> = ({
  size = 'md',
  icon,
  children,
  className = '',
  disabled,
  ...rest
}) => (
  <button
    type="button"
    disabled={disabled}
    className={`inline-flex items-center justify-center rounded-xl font-semibold bg-surface-container-low text-on-surface border border-outline-variant/40 hover:bg-surface-container transition-all whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${SIZE_CLASSES[size]} ${className}`}
    {...rest}
  >
    {icon && <span className="material-symbols-outlined text-[18px] text-primary">{icon}</span>}
    <span>{children}</span>
  </button>
);

/* 3. ARABIC & BANGLA BILINGUAL TYPOGRAPHY BLOCKS */
interface ArabicTextBlockProps {
  text: string;
  fontSize: number;
  onChangeFontSize?: (next: number) => void;
  onCopy?: () => void;
  tashkeelPreserved?: boolean;
  label?: string;
  compact?: boolean;
}

export const ArabicTextBlock: React.FC<ArabicTextBlockProps> = ({
  text,
  fontSize,
  onChangeFontSize,
  onCopy,
  tashkeelPreserved = true,
  label = 'Arabic Original Matn (النص العربي)',
  compact = false,
}) => (
  <div className="bg-card-white rounded-xl border border-outline-variant/35 shadow-xs overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-surface-container-low/65 border-b border-outline-variant/25">
      <div className="flex items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
          {label}
        </span>
        {tashkeelPreserved && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary-fixed/70 text-on-primary-fixed text-[10px] font-semibold">
            <span className="material-symbols-outlined text-[13px]">spellcheck</span>
            <span>Tashkeel Preserved</span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        {onChangeFontSize && (
          <div className="inline-flex items-center rounded-lg bg-card-white border border-outline-variant/30 px-1 py-0.5">
            <button
              type="button"
              onClick={() => onChangeFontSize(Math.max(18, fontSize - 2))}
              aria-label="Decrease Arabic font size"
              className="px-2 py-0.5 text-xs font-semibold text-on-surface-variant hover:text-primary"
            >
              A-
            </button>
            <span className="px-1.5 text-[11px] font-mono tabular-nums text-on-surface-variant">
              {fontSize}px
            </span>
            <button
              type="button"
              onClick={() => onChangeFontSize(Math.min(36, fontSize + 2))}
              aria-label="Increase Arabic font size"
              className="px-2 py-0.5 text-xs font-semibold text-on-surface-variant hover:text-primary"
            >
              A+
            </button>
          </div>
        )}
        {onCopy && (
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-card-white border border-outline-variant/30 text-xs font-medium text-on-surface-variant hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[15px]">content_copy</span>
            <span>Copy</span>
          </button>
        )}
      </div>
    </div>

    <div className={compact ? 'p-4' : 'p-5 sm:p-7'}>
      <p
        dir="rtl"
        lang="ar"
        className="font-arabic-script text-ink-dark text-start leading-[2.15] selection:bg-primary-fixed"
        style={{ fontSize: `${fontSize}px` }}
      >
        {text}
      </p>
    </div>
  </div>
);

interface BanglaTranslationBlockProps {
  text: string;
  fontSize: number;
  onChangeFontSize?: (next: number) => void;
  onCopy?: () => void;
  standardLabel?: string;
  label?: string;
  compact?: boolean;
}

export const BanglaTranslationBlock: React.FC<BanglaTranslationBlockProps> = ({
  text,
  fontSize,
  onChangeFontSize,
  onCopy,
  standardLabel,
  label = 'Bangla Scholarly Translation (বাংলা অনুবাদ)',
  compact = false,
}) => (
  <div className="bg-card-white rounded-xl border border-outline-variant/35 shadow-xs overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-surface-container-low/65 border-b border-outline-variant/25">
      <div className="flex items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-on-secondary-fixed-variant">
          {label}
        </span>
        {standardLabel && (
          <span className="px-2 py-0.5 rounded-md bg-tertiary-fixed text-on-tertiary-fixed text-[10px] font-semibold">
            {standardLabel}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        {onChangeFontSize && (
          <div className="inline-flex items-center rounded-lg bg-card-white border border-outline-variant/30 px-1 py-0.5">
            <button
              type="button"
              onClick={() => onChangeFontSize(Math.max(14, fontSize - 1))}
              aria-label="Decrease Bangla font size"
              className="px-2 py-0.5 text-xs font-semibold text-on-surface-variant hover:text-primary"
            >
              A-
            </button>
            <span className="px-1.5 text-[11px] font-mono tabular-nums text-on-surface-variant">
              {fontSize}px
            </span>
            <button
              type="button"
              onClick={() => onChangeFontSize(Math.min(26, fontSize + 1))}
              aria-label="Increase Bangla font size"
              className="px-2 py-0.5 text-xs font-semibold text-on-surface-variant hover:text-primary"
            >
              A+
            </button>
          </div>
        )}
        {onCopy && (
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-card-white border border-outline-variant/30 text-xs font-medium text-on-surface-variant hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[15px]">content_copy</span>
            <span>Copy</span>
          </button>
        )}
      </div>
    </div>

    <div className={compact ? 'p-4' : 'p-5 sm:p-7'}>
      <p
        dir="ltr"
        lang="bn"
        className="font-bangla-script text-ink-dark text-start leading-[1.85]"
        style={{ fontSize: `${fontSize}px` }}
      >
        {text}
      </p>
    </div>
  </div>
);

/* 4. VERIFICATION & PROVENANCE BADGES */
export const VerificationStatus: React.FC<{
  verificationStatus: 'Verified' | 'Unverified';
  reviewStatus?: ReviewStatus;
  gradeLabel?: string;
}> = ({ verificationStatus, reviewStatus, gradeLabel }) => {
  const isVerified = verificationStatus === 'Verified';
  const reviewMap: Record<ReviewStatus, string> = {
    verified: 'Reviewed & Verified',
    pending_review: 'Pending Review',
    needs_revision: 'Needs Revision',
    draft: 'Scholarly Draft',
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${
          isVerified
            ? 'bg-primary-fixed text-on-primary-fixed'
            : 'bg-tertiary-fixed text-on-tertiary-fixed'
        }`}
      >
        <span className="material-symbols-outlined text-[15px]">
          {isVerified ? 'verified' : 'pending'}
        </span>
        <span>{verificationStatus}</span>
        {gradeLabel && (
          <>
            <span aria-hidden="true">·</span>
            <span>{gradeLabel}</span>
          </>
        )}
      </span>
      {reviewStatus && (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-low text-on-surface-variant text-xs font-medium">
          <span className="material-symbols-outlined text-[14px]">fact_check</span>
          <span>{reviewMap[reviewStatus]}</span>
        </span>
      )}
    </div>
  );
};

export const ProvenanceBadge: React.FC<{ provenance: ContentProvenance }> = ({
  provenance,
}) => {
  const meta: Record<
    ContentProvenance,
    { label: string; icon: string; cls: string }
  > = {
    source_text: {
      label: 'Canonical Source Text',
      icon: 'menu_book',
      cls: 'bg-surface-container text-on-surface',
    },
    translation: {
      label: 'Verified Translation',
      icon: 'translate',
      cls: 'bg-secondary-container text-on-secondary-container',
    },
    ai_generated: {
      label: 'AI-Generated Study Draft',
      icon: 'auto_awesome',
      cls: 'bg-tertiary-fixed text-on-tertiary-fixed',
    },
    reviewer_approved: {
      label: 'Reviewer Approved',
      icon: 'verified_user',
      cls: 'bg-primary-fixed text-on-primary-fixed',
    },
    demo_sample: {
      label: 'Demonstration Fixture',
      icon: 'science',
      cls: 'bg-surface-container-low text-on-surface-variant border border-outline-variant/40',
    },
  };

  const item = meta[provenance];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${item.cls}`}
    >
      <span className="material-symbols-outlined text-[13px]">{item.icon}</span>
      <span>{item.label}</span>
    </span>
  );
};

/* 5. RESOURCE GENERATION STATUS BADGE */
export const GenerationStatus: React.FC<{ status: ResourceStatus }> = ({ status }) => {
  const cfg: Record<
    ResourceStatus,
    { label: string; icon: string; cls: string }
  > = {
    not_generated: {
      label: 'Not Generated',
      icon: 'radio_button_unchecked',
      cls: 'bg-surface-container-low text-on-surface-variant',
    },
    selected: {
      label: 'Selected',
      icon: 'check_box',
      cls: 'bg-primary-fixed/80 text-on-primary-fixed',
    },
    queued: {
      label: 'Queued',
      icon: 'schedule',
      cls: 'bg-tertiary-fixed text-on-tertiary-fixed',
    },
    generating: {
      label: 'Generating…',
      icon: 'progress_activity',
      cls: 'bg-primary text-on-primary',
    },
    generated: {
      label: 'Generated',
      icon: 'auto_awesome',
      cls: 'bg-secondary-container text-on-secondary-container',
    },
    needs_review: {
      label: 'Needs Review',
      icon: 'rate_review',
      cls: 'bg-tertiary-fixed text-on-tertiary-fixed',
    },
    approved: {
      label: 'Approved',
      icon: 'verified',
      cls: 'bg-primary-fixed text-on-primary-fixed',
    },
    rejected: {
      label: 'Rejected',
      icon: 'cancel',
      cls: 'bg-error-container text-on-error-container',
    },
    failed: {
      label: 'Failed',
      icon: 'error',
      cls: 'bg-error-container text-on-error-container',
    },
    superseded: {
      label: 'Superseded',
      icon: 'history',
      cls: 'bg-surface-container-low text-on-surface-variant',
    },
    archived: {
      label: 'Archived',
      icon: 'archive',
      cls: 'bg-surface-container-low text-on-surface-variant/80',
    },
  };

  const current = cfg[status] ?? cfg.not_generated;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap ${current.cls}`}
    >
      <span
        className={`material-symbols-outlined text-[14px] ${
          status === 'generating' ? 'animate-spin' : ''
        }`}
      >
        {current.icon}
      </span>
      <span>{current.label}</span>
    </span>
  );
};

export const EvidenceBadge: React.FC<{
  classification?: import('../../types').EvidenceClassification;
}> = ({ classification }) => {
  if (!classification) return null;
  const map: Record<
    import('../../types').EvidenceClassification,
    { label: string; cls: string }
  > = {
    primary_source_text: {
      label: 'Primary Source Text',
      cls: 'bg-primary-fixed text-on-primary-fixed',
    },
    recorded_classical_grading: {
      label: 'Recorded Classical Grading',
      cls: 'bg-primary-fixed/85 text-on-primary-fixed',
    },
    established_classical_commentary: {
      label: 'Established Commentary',
      cls: 'bg-secondary-container text-on-secondary-container',
    },
    secondary_scholarly_view: {
      label: 'Secondary Scholarly View',
      cls: 'bg-surface-container text-on-surface',
    },
    preliminary_ai_note: {
      label: 'Preliminary AI Study Note',
      cls: 'bg-tertiary-fixed/80 text-on-tertiary-fixed',
    },
    requires_scholar_verification: {
      label: 'Requires Scholar Verification',
      cls: 'bg-tertiary-fixed text-on-tertiary-fixed',
    },
    insufficient_evidence: {
      label: 'Insufficient Verified Evidence',
      cls: 'bg-error-container text-on-error-container',
    },
  };
  const info = map[classification];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap ${info.cls}`}
    >
      {info.label}
    </span>
  );
};

/* 6. PROGRESS INDICATOR */
export const ProgressIndicator: React.FC<{
  value: number;
  max: number;
  variant?: 'linear' | 'circular';
  label?: string;
}> = ({ value, max, variant = 'linear', label }) => {
  const safeMax = Math.max(1, max);
  const pct = Math.min(100, Math.round((value / safeMax) * 100));

  if (variant === 'circular') {
    const r = 34;
    const c = 2 * Math.PI * r;
    const offset = c * (1 - pct / 100);
    return (
      <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
        <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="transparent"
            stroke="#EAF0E9"
            strokeWidth="7"
          />
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="transparent"
            stroke="#145C45"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            className="transition-all duration-500"
          />
        </svg>
        <span className="absolute text-sm font-bold text-primary tabular-nums">{pct}%</span>
      </div>
    );
  }

  return (
    <div className="w-full">
      {label && (
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-on-surface-variant font-medium">{label}</span>
          <span className="font-bold text-primary tabular-nums">
            {value} / {max} ({pct}%)
          </span>
        </div>
      )}
      <div className="w-full h-2.5 bg-surface-container rounded-full overflow-hidden">
        <div
          className="h-full bg-primary-container rounded-full transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

/* 7. STATE PRIMITIVES (EMPTY, ERROR, LOADING, CONFIRMATION) */
export const EmptyState: React.FC<{
  icon?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon = 'menu_book', title, description, actionLabel, onAction }) => (
  <div className="clay-card rounded-xl p-8 sm:p-10 text-center flex flex-col items-center justify-center">
    <div className="w-12 h-12 rounded-xl bg-surface-container-low text-primary flex items-center justify-center mb-3">
      <span className="material-symbols-outlined text-[26px]">{icon}</span>
    </div>
    <h3 className="font-serif text-lg font-semibold text-on-surface">{title}</h3>
    <p className="text-sm text-on-surface-variant max-w-md mt-1 leading-relaxed">
      {description}
    </p>
    {actionLabel && onAction && (
      <PrimaryButton size="sm" onClick={onAction} className="mt-4">
        {actionLabel}
      </PrimaryButton>
    )}
  </div>
);

export const ErrorState: React.FC<{
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, message, actionLabel, onAction }) => (
  <div
    role="alert"
    className="rounded-xl bg-error-container/75 border border-error/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
  >
    <div className="flex items-start gap-3">
      <span className="material-symbols-outlined text-[22px] text-error shrink-0 mt-0.5">
        warning
      </span>
      <div>
        <h3 className="text-sm font-bold text-on-error-container">{title}</h3>
        <p className="text-xs text-on-error-container/90 mt-0.5 leading-relaxed">{message}</p>
      </div>
    </div>
    {actionLabel && onAction && (
      <SecondaryButton size="sm" onClick={onAction} className="shrink-0 bg-card-white">
        {actionLabel}
      </SecondaryButton>
    )}
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({
  label = 'Processing scholarly text…',
}) => (
  <div className="clay-card rounded-xl p-6 flex items-center gap-3">
    <span className="material-symbols-outlined text-[22px] text-primary animate-spin">
      progress_activity
    </span>
    <span className="text-sm font-medium text-on-surface">{label}</span>
  </div>
);

export const ConfirmationDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-ink-dark/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-card-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-outline-variant/40">
        <h3 className="font-serif text-xl font-semibold text-on-surface">{title}</h3>
        <p className="text-sm text-on-surface-variant mt-2 leading-relaxed">{message}</p>
        <div className="flex items-center justify-end gap-2.5 mt-6">
          <SecondaryButton size="sm" onClick={onCancel}>
            {cancelLabel}
          </SecondaryButton>
          <PrimaryButton size="sm" onClick={onConfirm}>
            {confirmLabel}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
};

/* 8. DASHBOARD ACTION CARD */
export const DashboardActionCard: React.FC<{
  stepCode: string;
  icon: string;
  title: string;
  description: string;
  ctaLabel: string;
  tone?: 'primary' | 'sage' | 'champagne';
  onClick: () => void;
}> = ({ stepCode, icon, title, description, ctaLabel, tone = 'primary', onClick }) => {
  const iconTone =
    tone === 'primary'
      ? 'bg-primary text-on-primary shadow-[0_4px_12px_rgba(20,92,69,0.22)]'
      : tone === 'sage'
        ? 'bg-secondary-container text-primary'
        : 'bg-tertiary-fixed text-on-tertiary-fixed';

  return (
    <button
      type="button"
      onClick={onClick}
      className="clay-card rounded-xl p-6 text-start flex flex-col justify-between gap-4 hover:shadow-[0_14px_30px_-6px_rgba(20,92,69,0.12)] hover:-translate-y-0.5 transition-all group cursor-pointer"
    >
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${iconTone}`}>
            <span className="material-symbols-outlined text-[24px]">{icon}</span>
          </div>
          <span className="text-[11px] font-mono font-semibold text-on-surface-variant px-2 py-0.5 rounded bg-surface-container-low">
            {stepCode}
          </span>
        </div>
        <h2 className="text-[17px] font-bold text-on-surface group-hover:text-primary transition-colors">
          {title}
        </h2>
        <p className="text-[13px] text-on-surface-variant mt-1.5 leading-relaxed">
          {description}
        </p>
      </div>
      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary pt-1">
        <span>{ctaLabel}</span>
        <span className="material-symbols-outlined text-[16px] group-hover:translate-x-0.5 transition-transform">
          arrow_forward
        </span>
      </div>
    </button>
  );
};

/* 9. SOURCE REFERENCE PANEL */
export const SourceReferencePanel: React.FC<{
  source: HadithSource;
  onOpenPdfPage?: (documentId: string, page: number) => void;
}> = ({ source, onOpenPdfPage }) => (
  <div className="bg-surface-container-low/80 rounded-xl p-4 border border-outline-variant/35 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[18px] text-primary">
          picture_as_pdf
        </span>
        <div>
          <p className="text-xs font-bold text-on-surface">{source.documentTitle}</p>
          <p className="text-[11px] text-on-surface-variant tabular-nums">
            {source.sourceType} · Page {source.sourcePage} · {source.manuscriptReference}
          </p>
        </div>
      </div>
      {onOpenPdfPage && source.documentId && (
        <SecondaryButton
          size="sm"
          icon="open_in_new"
          onClick={() => onOpenPdfPage(source.documentId, source.sourcePage)}
        >
          Open PDF Page {source.sourcePage}
        </SecondaryButton>
      )}
    </div>

    <div className="bg-card-white rounded-lg p-3 border border-outline-variant/25">
      <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
        Preserved Unedited Extracted Source Text
      </p>
      <p dir="rtl" lang="ar" className="font-arabic-script text-base text-ink-dark leading-[1.95]">
        {source.rawExtractedArabic}
      </p>
    </div>

    <div className="text-xs text-on-surface-variant">
      <span className="font-semibold text-on-surface">Sanad Lineage: </span>
      <span>{source.sanadLineage}</span>
    </div>
  </div>
);

/* 10. RESOURCE SELECTION CARD */
interface ResourceSelectionCardProps {
  meta: ResourceType;
  status: ResourceStatus;
  selected: boolean;
  summary?: string;
  errorMessage?: string;
  failedJob?: import('../../types').GenerationJobRecord;
  onToggleSelect: () => void;
  onInspect?: () => void;
  onRetry?: () => void;
}

export const ResourceSelectionCard: React.FC<ResourceSelectionCardProps> = ({
  meta,
  status,
  selected,
  summary,
  errorMessage,
  failedJob,
  onToggleSelect,
  onInspect,
  onRetry,
}) => {
  const hasContent = Boolean(summary);
  const isGenerating = status === 'generating' || status === 'queued';

  return (
    <div
      className={`rounded-xl p-5 flex flex-col justify-between gap-4 transition-all ${
        selected
          ? 'clay-card-raised ring-2 ring-primary/30'
          : 'clay-card hover:border-primary/30'
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={onToggleSelect}
            className="flex items-start gap-3 text-start flex-1 min-w-0 cursor-pointer"
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                selected
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-low text-primary'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">{meta.icon}</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-mono font-bold text-primary">
                  {meta.number}
                </span>
                <h3 className="text-[15px] font-bold text-on-surface truncate">
                  {meta.englishName}
                </h3>
              </div>
              <p className="font-bangla-script text-xs font-medium text-primary/90 mt-0.5">
                {meta.banglaSubtitle}
              </p>
            </div>
          </button>

          <button
            type="button"
            role="checkbox"
            aria-checked={selected}
            aria-label={`Select ${meta.englishName}`}
            onClick={onToggleSelect}
            className={`w-6 h-6 rounded-lg flex items-center justify-center border transition-colors shrink-0 ${
              selected
                ? 'bg-primary border-primary text-on-primary'
                : 'bg-card-white border-outline-variant text-transparent hover:border-primary'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">check</span>
          </button>
        </div>

        <p className="text-xs text-on-surface-variant leading-relaxed">
          {summary || meta.shortDescription}
        </p>

        {status === 'failed' && (errorMessage || failedJob) && (
          <div className="text-[11px] text-error bg-error-container/50 rounded-lg px-2.5 py-2 space-y-1">
            {failedJob && (
              <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold">
                <span>{failedJob.failureCategory}</span>
                <span>Attempt #{failedJob.attemptNumber}</span>
              </div>
            )}
            <p>{failedJob?.sanitisedError || errorMessage}</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-outline-variant/25">
        <GenerationStatus status={status} />

        <div className="flex items-center gap-1.5">
          {onRetry && (status === 'failed' || hasContent) && !isGenerating && (
            <button
              type="button"
              onClick={onRetry}
              disabled={failedJob && !failedJob.retryEligible}
              title={
                failedJob && !failedJob.retryEligible
                  ? 'Fix source validation issue before retrying'
                  : 'Retry / regenerate this resource'
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-low text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[14px]">refresh</span>
              <span>Retry</span>
            </button>
          )}

          {hasContent && onInspect && (
            <button
              type="button"
              onClick={onInspect}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-fixed/80 text-on-primary-fixed text-xs font-semibold hover:bg-primary-fixed transition-colors"
            >
              <span>Inspect</span>
              <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
