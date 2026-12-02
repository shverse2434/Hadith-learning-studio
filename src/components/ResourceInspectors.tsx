import React, { useEffect, useRef, useState } from 'react';
import { getResourceMeta } from '../data/resourceCatalogue';
import {
  ApiServiceError,
  synthesizeAudioTtsApi,
  validateResourceReviewApi,
} from '../services/api';
import {
  AudioSection,
  BackendCapabilities,
  GeneratedResource,
  MasterHadith,
  ResourceStatus,
  ResourceTypeId,
  ResourceVersionSnapshot,
  VisualNoteNode,
  VisualNoteStructured,
} from '../types';
import {
  EvidenceBadge,
  GenerationStatus,
  PrimaryButton,
  ProvenanceBadge,
  SecondaryButton,
} from './ui/DesignSystem';

/* ------------------------------------------------------------------ */
/* 1. AUDIO REVISION PLAYER (SERVER GEMINI TTS + BROWSER FALLBACK)    */
/* ------------------------------------------------------------------ */

export const AudioRevisionPlayer: React.FC<{
  resource: GeneratedResource;
  capabilities: BackendCapabilities;
  idToken?: string | null;
  onSaveAudioDataUrl?: (dataUrl: string, voiceName: string, ttsModel: string) => void;
  onLogAudioListen?: () => void;
  onNotify: (msg: string) => void;
}> = ({
  resource,
  capabilities,
  idToken,
  onSaveAudioDataUrl,
  onLogAudioListen,
  onNotify,
}) => {
  const structuredAudio = resource.structured?.audioRevision;
  const sections: AudioSection[] =
    structuredAudio?.sections && structuredAudio.sections.length > 0
      ? structuredAudio.sections
      : [
          ...(resource.arabicHighlights
            ? [
                {
                  id: 'sec-ar',
                  heading: 'Arabic Matn Recitation Cue',
                  textArabic: resource.arabicHighlights,
                  textBangla: '',
                },
              ]
            : []),
          {
            id: 'sec-bn',
            heading: 'Bangla Study Narration Script',
            textBangla: resource.banglaContent || resource.summary,
          },
          ...(resource.bulletPoints.length > 0
            ? [
                {
                  id: 'sec-pts',
                  heading: 'Key Takeaways for Revision',
                  textBangla: resource.bulletPoints.join('। '),
                },
              ]
            : []),
        ];

  const [voiceName, setVoiceName] = useState<'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr'>(
    (structuredAudio?.voiceName as 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr') || 'Kore'
  );
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [repeatLoop, setRepeatLoop] = useState(false);
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [localAudioUrl, setLocalAudioUrl] = useState<string | undefined>(
    structuredAudio?.audioDataUrl
  );
  const [isBrowserSpeaking, setIsBrowserSpeaking] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setLocalAudioUrl(structuredAudio?.audioDataUrl);
  }, [structuredAudio?.audioDataUrl, resource.id]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, localAudioUrl]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const combinedNarrationText = sections
    .map((s) =>
      [s.heading, s.textArabic, s.textBangla]
        .filter(Boolean)
        .join('. ')
    )
    .join('\n\n')
    .slice(0, 3400);

  const handleServerTts = async () => {
    if (!combinedNarrationText.trim()) return;
    setTtsError(null);
    setIsSynthesizing(true);
    try {
      const result = await synthesizeAudioTtsApi(combinedNarrationText, voiceName, idToken);
      const dataUrl = `data:${result.mimeType};base64,${result.audioBase64}`;
      setLocalAudioUrl(dataUrl);
      onSaveAudioDataUrl?.(dataUrl, result.voiceName, result.ttsModel);
      onLogAudioListen?.();
      onNotify(`Generated synthetic narration (${result.voiceName}) via ${result.ttsModel}.`);
    } catch (err) {
      const msg =
        err instanceof ApiServiceError
          ? err.message
          : 'Server Gemini TTS failed. You may still use browser speech synthesis below.';
      setTtsError(msg);
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleBrowserSpeech = (sectionOnly?: AudioSection) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setTtsError('Browser Speech Synthesis API is unavailable in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    if (isBrowserSpeaking && !sectionOnly) {
      setIsBrowserSpeaking(false);
      return;
    }

    const targetText = sectionOnly
      ? sectionOnly.textBangla || sectionOnly.textArabic || ''
      : sections.map((s) => s.textBangla || s.textArabic).filter(Boolean).join('. ');

    if (!targetText.trim()) return;

    const utter = new SpeechSynthesisUtterance(targetText);
    utter.lang = sectionOnly?.textArabic && !sectionOnly.textBangla ? 'ar-SA' : 'bn-BD';
    utter.rate = playbackRate;
    utter.onend = () => setIsBrowserSpeaking(false);
    utter.onerror = () => setIsBrowserSpeaking(false);
    setIsBrowserSpeaking(true);
    onLogAudioListen?.();
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="space-y-4">
      {/* Honest Synthetic Speech Notice */}
      <div className="rounded-xl bg-tertiary-fixed/70 border border-champagne-accent/40 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-on-tertiary-fixed">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">record_voice_over</span>
          <span>
            <strong className="font-bold">Synthetic Speech Narration:</strong> Generated for study
            revision using{' '}
            {localAudioUrl
              ? structuredAudio?.ttsModel || capabilities.ttsModelId || 'Gemini TTS'
              : 'Browser Speech Fallback'}{' '}
            (not a human Qari recitation).
          </span>
        </div>
        <span className="px-2 py-0.5 rounded bg-card-white/80 font-mono text-[10px] font-bold">
          Voice: {voiceName}
        </span>
      </div>

      {/* Controls Bar */}
      <div className="rounded-xl bg-surface-container-low/80 border border-outline-variant/35 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-[11px] font-bold text-on-surface-variant">
              Voice:
              <select
                value={voiceName}
                onChange={(e) =>
                  setVoiceName(e.target.value as 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr')
                }
                className="ms-1.5 rounded-lg bg-card-white border border-outline-variant/40 px-2 py-1 text-xs font-semibold text-ink-dark"
              >
                <option value="Kore">Kore (Balanced)</option>
                <option value="Charon">Charon (Deep Scholarly)</option>
                <option value="Puck">Puck (Clear)</option>
                <option value="Fenrir">Fenrir (Firm)</option>
                <option value="Zephyr">Zephyr (Gentle)</option>
              </select>
            </label>

            <label className="text-[11px] font-bold text-on-surface-variant">
              Speed:
              <select
                value={playbackRate}
                onChange={(e) => setPlaybackRate(Number(e.target.value))}
                className="ms-1.5 rounded-lg bg-card-white border border-outline-variant/40 px-2 py-1 text-xs font-semibold tabular-nums text-ink-dark"
              >
                <option value={0.75}>0.75x</option>
                <option value={1}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => setRepeatLoop((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                repeatLoop
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-card-white text-on-surface-variant border-outline-variant/40'
              }`}
            >
              Repeat: {repeatLoop ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PrimaryButton
              size="sm"
              icon={isSynthesizing ? 'progress_activity' : 'graphic_eq'}
              disabled={isSynthesizing}
              onClick={handleServerTts}
            >
              {isSynthesizing
                ? 'Synthesizing WAV…'
                : capabilities.ttsConfigured
                  ? 'Generate Server Gemini Audio'
                  : 'Try Server TTS (Unconfigured)'}
            </PrimaryButton>
            <SecondaryButton
              size="sm"
              icon={isBrowserSpeaking ? 'stop' : 'volume_up'}
              onClick={() => handleBrowserSpeech()}
            >
              {isBrowserSpeaking ? 'Stop Browser Audio' : 'Browser Fallback Speech'}
            </SecondaryButton>
          </div>
        </div>

        {ttsError && (
          <p className="text-xs text-error bg-error-container/60 rounded-lg px-3 py-2">
            {ttsError}
          </p>
        )}

        {localAudioUrl && (
          <div className="pt-2 space-y-2">
            <audio
              ref={audioRef}
              controls
              loop={repeatLoop}
              src={localAudioUrl}
              onPlay={() => onLogAudioListen?.()}
              className="w-full h-10"
            />
            <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
              <span>Server WAV audio ready for offline study.</span>
              <a
                href={localAudioUrl}
                download={`${resource.masterHadithId}-audio-revision.wav`}
                className="font-bold text-primary hover:underline inline-flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[15px]">download</span>
                <span>Download WAV</span>
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Synchronized Section Transcript */}
      <div className="space-y-2.5">
        <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
          Study Narration Sections ({sections.length})
        </p>
        {sections.map((sec, idx) => (
          <div
            key={sec.id}
            onClick={() => setActiveSectionIdx(idx)}
            className={`rounded-xl p-4 border transition-all cursor-pointer space-y-2 ${
              activeSectionIdx === idx
                ? 'bg-card-white border-primary/45 shadow-xs'
                : 'bg-surface-container-low/65 border-outline-variant/30'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-primary">
                {idx + 1}. {sec.heading}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveSectionIdx(idx);
                  handleBrowserSpeech(sec);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container text-[11px] font-semibold text-ink-dark hover:text-primary"
              >
                <span className="material-symbols-outlined text-[14px]">play_arrow</span>
                <span>Read Section</span>
              </button>
            </div>
            {sec.textArabic && (
              <p
                dir="rtl"
                lang="ar"
                className="font-arabic-script text-lg text-ink-dark leading-[1.95]"
              >
                {sec.textArabic}
              </p>
            )}
            {sec.textBangla && (
              <p
                dir="ltr"
                lang="bn"
                className="font-bangla-script text-sm text-on-surface-variant leading-relaxed"
              >
                {sec.textBangla}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 2. VISUAL NOTE INTERACTIVE DIAGRAM RENDERER & BUILDER              */
/* ------------------------------------------------------------------ */

export const VisualNoteRenderer: React.FC<{
  visualNote?: VisualNoteStructured;
  arabicHighlights: string;
  banglaContent: string;
  bulletPoints: string[];
  editable?: boolean;
  onChangeVisualNote?: (next: VisualNoteStructured) => void;
}> = ({
  visualNote,
  arabicHighlights,
  banglaContent,
  bulletPoints,
  editable = false,
  onChangeVisualNote,
}) => {
  const [newNodeBangla, setNewNodeBangla] = useState('');
  const [newNodeArabic, setNewNodeArabic] = useState('');
  const [newNodeRole, setNewNodeRole] =
    useState<VisualNoteNode['role']>('scholarly_interpretation');
  const [newNodeDetail, setNewNodeDetail] = useState('');

  const effectiveDiagram: VisualNoteStructured = visualNote ?? {
    diagramType: 'concept_map',
    title: 'Structured Hadith Concept Overview',
    titleBangla: 'হাদিসের কাঠামোগত ধারণা-চিত্র',
    nodes: [
      ...(arabicHighlights
        ? [
            {
              id: 'n-src',
              labelArabic: arabicHighlights,
              labelBangla: 'মূল আরবী পাঠ ও পরিভাষা',
              role: 'source_supported' as const,
              detail: banglaContent || 'Primary Hadith wording anchored in text.',
            },
          ]
        : []),
      ...bulletPoints.map((pt, idx) => ({
        id: `n-pt-${idx}`,
        labelBangla: pt.slice(0, 72),
        role: 'ai_visual_arrangement' as const,
        detail: pt,
      })),
    ],
    edges: bulletPoints.map((_, idx) => ({
      fromId: 'n-src',
      toId: `n-pt-${idx}`,
      relationLabel: 'Derives / Explains',
    })),
  };

  const roleStyle = (role: VisualNoteNode['role']) => {
    if (role === 'source_supported') {
      return {
        badge: 'Source Supported',
        cardCls: 'bg-primary-fixed/40 border-primary/40',
        pillCls: 'bg-primary text-on-primary',
      };
    }
    if (role === 'scholarly_interpretation') {
      return {
        badge: 'Scholarly Interpretation',
        cardCls: 'bg-secondary-container/50 border-secondary/40',
        pillCls: 'bg-secondary text-white',
      };
    }
    return {
      badge: 'AI Visual Arrangement',
      cardCls: 'bg-tertiary-fixed/50 border-champagne-accent/45',
      pillCls: 'bg-champagne-accent text-ink-dark',
    };
  };

  const handleAddNode = () => {
    if (!newNodeBangla.trim() || !onChangeVisualNote) return;
    const nextNode: VisualNoteNode = {
      id: `n-${Date.now()}`,
      labelArabic: newNodeArabic.trim() || undefined,
      labelBangla: newNodeBangla.trim(),
      role: newNodeRole,
      detail: newNodeDetail.trim() || newNodeBangla.trim(),
    };
    const nextEdges =
      effectiveDiagram.nodes.length > 0
        ? [
            ...effectiveDiagram.edges,
            {
              fromId: effectiveDiagram.nodes[0].id,
              toId: nextNode.id,
              relationLabel: 'Connected Note',
            },
          ]
        : effectiveDiagram.edges;
    onChangeVisualNote({
      ...effectiveDiagram,
      nodes: [...effectiveDiagram.nodes, nextNode],
      edges: nextEdges,
    });
    setNewNodeBangla('');
    setNewNodeArabic('');
    setNewNodeDetail('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
            {effectiveDiagram.diagramType.replace(/_/g, ' ')}
          </p>
          <h3 className="font-serif text-lg font-bold text-ink-dark">
            {effectiveDiagram.title} —{' '}
            <span className="font-bangla-script">{effectiveDiagram.titleBangla}</span>
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
          <span className="px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed">
            Source Supported
          </span>
          <span className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container">
            Scholarly Interpretation
          </span>
          <span className="px-2 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed">
            AI Layout
          </span>
        </div>
      </div>

      {/* Native Responsive Concept Nodes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {effectiveDiagram.nodes.map((node, idx) => {
          const st = roleStyle(node.role);
          const incomingEdge = effectiveDiagram.edges.find((e) => e.toId === node.id);
          return (
            <div
              key={node.id}
              className={`rounded-xl p-4 border space-y-2 ${st.cardCls}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-ink-dark">
                  Node {idx + 1}
                  {incomingEdge ? ` · ${incomingEdge.relationLabel}` : ''}
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${st.pillCls}`}>
                  {st.badge}
                </span>
              </div>
              {node.labelArabic && (
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-arabic-script text-lg text-ink-dark leading-[1.9]"
                >
                  {node.labelArabic}
                </p>
              )}
              <p dir="ltr" lang="bn" className="font-bangla-script text-sm font-bold text-ink-dark">
                {node.labelBangla}
              </p>
              {node.detail && node.detail !== node.labelBangla && (
                <p
                  dir="ltr"
                  lang="bn"
                  className="font-bangla-script text-xs text-on-surface-variant leading-relaxed"
                >
                  {node.detail}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {effectiveDiagram.comparisonRows && effectiveDiagram.comparisonRows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-outline-variant/35">
          <table className="w-full text-xs text-start">
            <thead className="bg-surface-container-low text-on-surface-variant uppercase text-[10px]">
              <tr>
                <th className="p-3 text-start">Aspect</th>
                <th className="p-3 text-start">Column A</th>
                <th className="p-3 text-start">Column B</th>
                <th className="p-3 text-start">Basis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25">
              {effectiveDiagram.comparisonRows.map((row, idx) => (
                <tr key={idx}>
                  <td className="p-3 font-bold text-ink-dark">{row.aspect}</td>
                  <td className="p-3 font-bangla-script">{row.columnA}</td>
                  <td className="p-3 font-bangla-script">{row.columnB}</td>
                  <td className="p-3">
                    <EvidenceBadge classification={row.evidenceBasis} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editable && onChangeVisualNote && (
        <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/35 space-y-3">
          <p className="text-xs font-bold text-ink-dark">Add Visual Concept Node</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              dir="rtl"
              lang="ar"
              value={newNodeArabic}
              onChange={(e) => setNewNodeArabic(e.target.value)}
              placeholder="Arabic label (optional)"
              className="rounded-lg bg-card-white px-3 py-2 text-sm font-arabic-script border border-outline-variant/30"
            />
            <input
              dir="ltr"
              lang="bn"
              value={newNodeBangla}
              onChange={(e) => setNewNodeBangla(e.target.value)}
              placeholder="Bangla concept title"
              className="rounded-lg bg-card-white px-3 py-2 text-xs font-bangla-script border border-outline-variant/30"
            />
            <select
              value={newNodeRole}
              onChange={(e) => setNewNodeRole(e.target.value as VisualNoteNode['role'])}
              className="rounded-lg bg-card-white px-3 py-2 text-xs border border-outline-variant/30"
            >
              <option value="source_supported">Source Supported</option>
              <option value="scholarly_interpretation">Scholarly Interpretation</option>
              <option value="ai_visual_arrangement">AI Visual Arrangement</option>
            </select>
            <input
              value={newNodeDetail}
              onChange={(e) => setNewNodeDetail(e.target.value)}
              placeholder="Supporting explanation..."
              className="rounded-lg bg-card-white px-3 py-2 text-xs border border-outline-variant/30"
            />
          </div>
          <SecondaryButton size="sm" icon="add" onClick={handleAddNode}>
            Append Node to Diagram
          </SecondaryButton>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 3. SPECIALIZED STRUCTURED RENDERER FOR ALL 10 RESOURCE TYPES       */
/* ------------------------------------------------------------------ */

export const ResourceStructuredBody: React.FC<{
  resource: GeneratedResource;
  capabilities: BackendCapabilities;
  idToken?: string | null;
  onSaveAudioDataUrl?: (dataUrl: string, voiceName: string, ttsModel: string) => void;
  onLogAudioListen?: () => void;
  onOpenRevision?: () => void;
  onNotify: (msg: string) => void;
}> = ({
  resource,
  capabilities,
  idToken,
  onSaveAudioDataUrl,
  onLogAudioListen,
  onOpenRevision,
  onNotify,
}) => {
  const [revealedQaIds, setRevealedQaIds] = useState<Record<string, boolean>>({});
  const meta = getResourceMeta(resource.resourceTypeId);

  return (
    <div className="space-y-4">
      {(meta.requiresEditorialDisclaimer || resource.resourceTypeId === 'fiqh-note') && (
        <div className="rounded-xl bg-tertiary-fixed/70 border border-champagne-accent/40 p-3.5 text-xs text-on-tertiary-fixed">
          <span className="font-bold">Scholarly Study Draft — Not a Fatwa: </span>
          {resource.structured?.fiqhNote?.nonFatwaNotice ||
            'AI-assisted Fiqh notes and comparative scholarly views are educational summaries and must not be treated as binding religious verdicts (fatwa) without qualified scholar consultation.'}
        </div>
      )}

      {resource.insufficientEvidenceNote && (
        <div className="rounded-xl bg-error-container/70 border border-error/30 p-3.5 text-xs text-on-error-container">
          <span className="font-bold">Scholarly Evidence Guardrail: </span>
          {resource.insufficientEvidenceNote}
        </div>
      )}

      {/* 01. FIQH NOTE */}
      {resource.resourceTypeId === 'fiqh-note' && resource.structured?.fiqhNote && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-primary-fixed/35 p-3.5 space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
              Explicit Hadith Wording
            </p>
            <ul className="list-disc ps-4 text-xs font-bangla-script space-y-1 text-ink-dark">
              {resource.structured.fiqhNote.explicitWording.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl bg-secondary-container/45 p-3.5 space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-on-secondary-container">
              Classical Scholarly Interpretation
            </p>
            <ul className="list-disc ps-4 text-xs font-bangla-script space-y-1 text-ink-dark">
              {resource.structured.fiqhNote.scholarlyInterpretation.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl bg-tertiary-fixed/50 p-3.5 space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-on-tertiary-fixed">
              Juristic Inference (Istinbat)
            </p>
            <ul className="list-disc ps-4 text-xs font-bangla-script space-y-1 text-ink-dark">
              {resource.structured.fiqhNote.juristicInference.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* 02. RAWI PROFILE */}
      {resource.resourceTypeId === 'rawi-profile' && resource.structured?.rawiProfile && (
        <div className="space-y-3">
          {resource.structured.rawiProfile.chainContinuityNote && (
            <p className="text-xs font-bangla-script bg-surface-container-low p-3 rounded-xl text-on-surface-variant">
              {resource.structured.rawiProfile.chainContinuityNote}
            </p>
          )}
          <div className="space-y-2.5">
            {resource.structured.rawiProfile.narrators.map((n, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-outline-variant/35 bg-card-white p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span
                      dir="rtl"
                      lang="ar"
                      className="font-arabic-script text-base font-bold text-primary me-2"
                    >
                      {n.nameArabic}
                    </span>
                    <span className="text-sm font-bold text-ink-dark">{n.nameEnglish}</span>
                    {n.nameBangla && (
                      <span className="font-bangla-script text-xs text-on-surface-variant ms-2">
                        ({n.nameBangla})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed text-[10px] font-bold">
                      {n.reliabilityGrade}
                    </span>
                    {n.verificationNeeded && (
                      <span className="px-2 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed text-[10px] font-bold">
                        Verification Needed
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-on-surface-variant">
                  Tabakah: {n.generationTabakah} · {n.datesOrLocation}
                </p>
                {n.evidenceNote && (
                  <p className="text-xs font-bangla-script text-ink-dark">{n.evidenceNote}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 03. VOCABULARY */}
      {resource.resourceTypeId === 'vocabulary' && resource.structured?.vocabulary && (
        <div className="overflow-x-auto rounded-xl border border-outline-variant/35">
          <table className="w-full text-xs text-start">
            <thead className="bg-surface-container-low text-on-surface-variant uppercase text-[10px]">
              <tr>
                <th className="p-3 text-start">Arabic</th>
                <th className="p-3 text-start">Root</th>
                <th className="p-3 text-start">Morphology</th>
                <th className="p-3 text-start">Bangla</th>
                <th className="p-3 text-start">English Gloss</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25">
              {resource.structured.vocabulary.entries.map((v, idx) => (
                <tr key={idx}>
                  <td dir="rtl" lang="ar" className="p-3 font-arabic-script text-lg text-primary">
                    {v.arabicWord}
                  </td>
                  <td dir="rtl" lang="ar" className="p-3 font-arabic-script text-sm">
                    {v.rootLetters}
                  </td>
                  <td className="p-3 font-bangla-script text-on-surface-variant">{v.morphology}</td>
                  <td className="p-3 font-bangla-script font-semibold text-ink-dark">
                    {v.banglaMeaning}
                  </td>
                  <td className="p-3 text-on-surface-variant">{v.englishGloss}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 04. HADITH GRADING */}
      {resource.resourceTypeId === 'hadith-grading' && resource.structured?.hadithGrading && (
        <div className="rounded-xl bg-surface-container-low/80 border border-outline-variant/35 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-ink-dark">
              {resource.structured.hadithGrading.gradingStatement}
            </p>
            <EvidenceBadge classification={resource.evidenceClassification} />
          </div>
          {resource.structured.hadithGrading.insufficientSourcesWarning && (
            <div className="rounded-lg bg-error-container/70 p-3 text-xs font-bold text-on-error-container">
              {resource.structured.hadithGrading.insufficientSourcesWarning}
            </div>
          )}
          {resource.structured.hadithGrading.recordedSources.length > 0 && (
            <div className="space-y-1.5">
              {resource.structured.hadithGrading.recordedSources.map((src, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between bg-card-white rounded-lg px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-ink-dark">{src.sourceName}</span>
                  <span className="px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed font-bold">
                    {src.ruling}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 05. SCHOLARLY VIEWS */}
      {resource.resourceTypeId === 'scholarly-views' && resource.structured?.scholarlyViews && (
        <div className="space-y-2.5">
          {resource.structured.scholarlyViews.positions.map((pos, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-outline-variant/35 bg-card-white p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-primary">{pos.scholarOrSchool}</span>
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-surface-container-low text-[10px] font-semibold">
                    {pos.citationType.replace('_', ' ')}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      pos.status === 'agreed'
                        ? 'bg-primary-fixed text-on-primary-fixed'
                        : 'bg-tertiary-fixed text-on-tertiary-fixed'
                    }`}
                  >
                    {pos.status === 'agreed' ? 'Agreed' : 'Differed'}
                  </span>
                </div>
              </div>
              {pos.arabicQuote && (
                <p dir="rtl" lang="ar" className="font-arabic-script text-base text-ink-dark">
                  {pos.arabicQuote}
                </p>
              )}
              <p dir="ltr" lang="bn" className="font-bangla-script text-xs text-on-surface-variant">
                {pos.banglaSummary}
              </p>
              <p className="text-[10px] text-on-surface-variant">{pos.sourceReference}</p>
            </div>
          ))}
        </div>
      )}

      {/* 06. Q&A BANK */}
      {resource.resourceTypeId === 'qa-bank' && resource.qaItems && resource.qaItems.length > 0 && (
        <div className="space-y-2.5">
          {resource.qaItems.map((qa, idx) => {
            const shown = Boolean(revealedQaIds[qa.id]);
            return (
              <div
                key={qa.id}
                className="rounded-xl border border-outline-variant/35 bg-surface-container-low/70 p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                    Q{idx + 1} · {qa.level}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedQaIds((prev) => ({ ...prev, [qa.id]: !prev[qa.id] }))
                    }
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    {shown ? 'Hide Answer' : 'Reveal Answer'}
                  </button>
                </div>
                {qa.questionArabic && (
                  <p dir="rtl" lang="ar" className="font-arabic-script text-base text-ink-dark">
                    {qa.questionArabic}
                  </p>
                )}
                <p className="font-bangla-script text-sm font-bold text-ink-dark">
                  {qa.questionBangla}
                </p>
                {shown && (
                  <div className="rounded-lg bg-card-white p-3 space-y-1 border border-outline-variant/25">
                    <p className="font-bangla-script text-xs text-ink-dark leading-relaxed">
                      {qa.answerBangla}
                    </p>
                    <p className="text-[10px] text-on-surface-variant">Source: {qa.sourceRef}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 07 & 08. MCQ BANK / FLASHCARDS */}
      {(resource.resourceTypeId === 'mcq-bank' || resource.resourceTypeId === 'flashcards') && (
        <div className="rounded-xl bg-primary-fixed/35 border border-primary/25 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-primary">
              {resource.resourceTypeId === 'mcq-bank'
                ? `${resource.quizItems?.length ?? 0} Instant-Feedback MCQ Items Ready`
                : `${resource.flashcardItems?.length ?? 0} Bilingual Spaced-Repetition Cards Ready`}
            </p>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              Practice interactively in the Revision Workspace with recorded history.
            </p>
          </div>
          {onOpenRevision && (
            <PrimaryButton size="sm" icon="play_arrow" onClick={onOpenRevision}>
              Open in Revision Workspace
            </PrimaryButton>
          )}
        </div>
      )}

      {/* 09. VISUAL NOTE */}
      {resource.resourceTypeId === 'visual-note' ? (
        <VisualNoteRenderer
          visualNote={resource.structured?.visualNote}
          arabicHighlights={resource.arabicHighlights}
          banglaContent={resource.banglaContent}
          bulletPoints={resource.bulletPoints}
        />
      ) : resource.resourceTypeId === 'audio-revision' ? (
        <AudioRevisionPlayer
          resource={resource}
          capabilities={capabilities}
          idToken={idToken}
          onSaveAudioDataUrl={onSaveAudioDataUrl}
          onLogAudioListen={onLogAudioListen}
          onNotify={onNotify}
        />
      ) : (
        <>
          {resource.arabicHighlights && (
            <div className="rounded-xl bg-surface-container-low p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-primary mb-1.5">
                Arabic Highlights (RTL)
              </p>
              <p dir="rtl" lang="ar" className="font-arabic-script text-xl text-ink-dark leading-[2]">
                {resource.arabicHighlights}
              </p>
            </div>
          )}

          {resource.banglaContent && (
            <div className="rounded-xl bg-card-white border border-outline-variant/35 p-4 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-on-secondary-fixed-variant">
                Bangla Study Content (LTR)
              </p>
              <p
                dir="ltr"
                lang="bn"
                className="font-bangla-script text-[15px] text-ink-dark leading-relaxed"
              >
                {resource.banglaContent}
              </p>
            </div>
          )}

          {resource.bulletPoints.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-ink-dark">Key Scholarly Points</p>
              <ul className="list-disc ps-5 space-y-1.5 text-sm font-bangla-script text-on-surface-variant">
                {resource.bulletPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 4. RESOURCE DETAIL INSPECTOR + EDITOR + VERSION HISTORY MODAL      */
/* ------------------------------------------------------------------ */

interface ResourceInspectorModalProps {
  resource: GeneratedResource;
  hadith: MasterHadith;
  versions: ResourceVersionSnapshot[];
  capabilities: BackendCapabilities;
  idToken?: string | null;
  editorName: string;
  onClose: () => void;
  onSaveEdit: (
    resourceTypeId: ResourceTypeId,
    updated: GeneratedResource,
    changeNote: string
  ) => void;
  onTransitionStatus: (
    resourceTypeId: ResourceTypeId,
    nextStatus: ResourceStatus,
    reviewNotes: string
  ) => void;
  onRegenerate: (resourceTypeId: ResourceTypeId) => void;
  onOpenRevision: () => void;
  onLogAudioListen: () => void;
  onNotify: (msg: string) => void;
}

export const ResourceInspectorModal: React.FC<ResourceInspectorModalProps> = ({
  resource,
  hadith,
  versions,
  capabilities,
  idToken,
  onClose,
  onSaveEdit,
  onTransitionStatus,
  onRegenerate,
  onOpenRevision,
  onLogAudioListen,
  onNotify,
}) => {
  const meta = getResourceMeta(resource.resourceTypeId);
  const [tab, setTab] = useState<'view' | 'edit' | 'history'>('view');

  const [draftSummary, setDraftSummary] = useState(resource.summary);
  const [draftArabic, setDraftArabic] = useState(resource.arabicHighlights);
  const [draftBangla, setDraftBangla] = useState(resource.banglaContent);
  const [draftBullets, setDraftBullets] = useState(resource.bulletPoints.join('\n'));
  const [draftVisualNote, setDraftVisualNote] = useState<VisualNoteStructured | undefined>(
    resource.structured?.visualNote
  );
  const [changeNote, setChangeNote] = useState('');
  const [reviewNotes, setReviewNotes] = useState(resource.reviewNotes || '');
  const [reviewError, setReviewError] = useState<string | null>(null);

  const historyForThis = versions
    .filter(
      (v) => v.masterHadithId === hadith.id && v.resourceTypeId === resource.resourceTypeId
    )
    .sort((a, b) => b.versionNumber - a.versionNumber);

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: GeneratedResource = {
      ...resource,
      summary: draftSummary.trim() || resource.summary,
      arabicHighlights: draftArabic.trim(),
      banglaContent: draftBangla.trim(),
      bulletPoints: draftBullets
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      structured:
        resource.resourceTypeId === 'visual-note' && draftVisualNote
          ? { ...(resource.structured ?? {}), visualNote: draftVisualNote }
          : resource.structured,
      versionNumber: (resource.versionNumber ?? 1) + 1,
      updatedAt: new Date().toISOString(),
    };
    onSaveEdit(
      resource.resourceTypeId,
      updated,
      changeNote.trim() || 'Edited resource content in inspector'
    );
    setTab('view');
  };

  const handleStatusClick = async (nextStatus: ResourceStatus) => {
    setReviewError(null);
    try {
      await validateResourceReviewApi(
        {
          masterHadithId: hadith.id,
          resourceTypeId: resource.resourceTypeId,
          nextStatus,
          reviewNotes,
          scope: idToken ? 'institutional' : 'personal',
        },
        idToken
      );
      onTransitionStatus(resource.resourceTypeId, nextStatus, reviewNotes);
    } catch (err) {
      if (err instanceof ApiServiceError && err.status === 403) {
        setReviewError(err.message);
      } else {
        // Fallback when user is in local personal draft workspace
        onTransitionStatus(resource.resourceTypeId, nextStatus, reviewNotes);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-ink-dark/45 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-card-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-outline-variant/40 my-auto max-h-[92vh] overflow-y-auto space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="text-xs font-mono font-bold text-primary">
                {meta.number} · {hadith.id}
              </span>
              <GenerationStatus status={resource.status} />
              <ProvenanceBadge provenance={resource.provenance} />
              <EvidenceBadge classification={resource.evidenceClassification} />
            </div>
            <h2 className="font-serif text-2xl font-bold text-ink-dark">
              {meta.englishName} —{' '}
              <span className="font-bangla-script">{meta.banglaSubtitle}</span>
            </h2>
            <p className="text-[11px] text-on-surface-variant mt-1">
              v{resource.versionNumber ?? 1} · Model: {resource.modelId || 'curated/demo'} · Prompt:{' '}
              {resource.promptVersion || 'step3.v1'} · Lang: {resource.language || 'ar-bn'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="w-8 h-8 rounded-lg hover:bg-surface-container-low flex items-center justify-center shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Inspector Tabs */}
        <div className="flex items-center gap-1 p-1 bg-surface-container-low rounded-xl w-fit">
          {(
            [
              ['view', 'Inspect Content'],
              ['edit', 'Edit & Revise'],
              ['history', `Versions (${historyForThis.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === key
                  ? 'bg-card-white text-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-ink-dark'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'view' && (
          <ResourceStructuredBody
            resource={resource}
            capabilities={capabilities}
            idToken={idToken}
            onSaveAudioDataUrl={(dataUrl, voiceName, ttsModel) => {
              onSaveEdit(
                resource.resourceTypeId,
                {
                  ...resource,
                  structured: {
                    ...(resource.structured ?? {}),
                    audioRevision: {
                      ...(resource.structured?.audioRevision ?? {
                        audioKind: 'synthetic_tts',
                        sections: [],
                      }),
                      voiceName,
                      ttsModel,
                      mimeType: 'audio/wav',
                      audioDataUrl: dataUrl,
                    },
                  },
                },
                `Synthesized Gemini TTS audio (${voiceName})`
              );
            }}
            onLogAudioListen={onLogAudioListen}
            onOpenRevision={() => {
              onClose();
              onOpenRevision();
            }}
            onNotify={onNotify}
          />
        )}

        {tab === 'edit' && (
          <form onSubmit={handleSaveEditor} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Summary (English / Metadata)
              </label>
              <input
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2 text-xs text-ink-dark"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Arabic Highlights (RTL)
              </label>
              <textarea
                dir="rtl"
                lang="ar"
                rows={3}
                value={draftArabic}
                onChange={(e) => setDraftArabic(e.target.value)}
                className="w-full rounded-xl bg-surface-container-low p-3 font-arabic-script text-lg text-ink-dark leading-[1.95]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Bangla Study Content (LTR)
              </label>
              <textarea
                dir="ltr"
                lang="bn"
                rows={4}
                value={draftBangla}
                onChange={(e) => setDraftBangla(e.target.value)}
                className="w-full rounded-xl bg-surface-container-low p-3 font-bangla-script text-sm text-ink-dark leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Scholarly Bullet Points (one per line)
              </label>
              <textarea
                dir="ltr"
                lang="bn"
                rows={4}
                value={draftBullets}
                onChange={(e) => setDraftBullets(e.target.value)}
                className="w-full rounded-xl bg-surface-container-low p-3 font-bangla-script text-xs text-ink-dark"
              />
            </div>

            {resource.resourceTypeId === 'visual-note' && (
              <VisualNoteRenderer
                visualNote={draftVisualNote}
                arabicHighlights={draftArabic}
                banglaContent={draftBangla}
                bulletPoints={draftBullets.split('\n').filter(Boolean)}
                editable
                onChangeVisualNote={setDraftVisualNote}
              />
            )}

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Version Change Note
              </label>
              <input
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                placeholder="Describe editorial correction or addition..."
                className="w-full rounded-xl bg-surface-container-low px-3.5 py-2 text-xs text-ink-dark"
              />
            </div>

            <div className="flex justify-end gap-2">
              <SecondaryButton size="sm" onClick={() => setTab('view')}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" size="sm" icon="save">
                Save New Version (v{(resource.versionNumber ?? 1) + 1})
              </PrimaryButton>
            </div>
          </form>
        )}

        {tab === 'history' && (
          <div className="space-y-2.5">
            {historyForThis.length === 0 ? (
              <p className="text-xs text-on-surface-variant py-6 text-center">
                No previous revision snapshots recorded yet. Edit or regenerate this resource to
                record full version history.
              </p>
            ) : (
              historyForThis.map((ver) => (
                <div
                  key={ver.id}
                  className="rounded-xl border border-outline-variant/35 bg-surface-container-low/70 p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-primary">
                      v{ver.versionNumber} · {ver.status}
                    </span>
                    <span className="text-[11px] text-on-surface-variant">
                      {ver.modelId} ({ver.promptVersion}) · {ver.language}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-ink-dark">{ver.changeNote}</p>
                  <p className="text-[11px] text-on-surface-variant">
                    Editor: {ver.editorName} · {new Date(ver.createdAt).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {/* Review Workflow Footer */}
        <div className="pt-4 border-t border-outline-variant/25 space-y-3">
          {reviewError && (
            <div className="rounded-xl bg-error-container/70 p-3 text-xs text-on-error-container">
              {reviewError}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Optional scholar review note before status change..."
              className="flex-1 rounded-xl bg-surface-container-low px-3 py-2 text-xs text-ink-dark"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <PrimaryButton
                size="sm"
                icon="verified"
                onClick={() => handleStatusClick('approved')}
              >
                Approve
              </PrimaryButton>
              <SecondaryButton
                size="sm"
                icon="rate_review"
                onClick={() => handleStatusClick('needs_review')}
              >
                Needs Review
              </SecondaryButton>
              <SecondaryButton
                size="sm"
                icon="cancel"
                onClick={() => handleStatusClick('rejected')}
              >
                Reject
              </SecondaryButton>
              <SecondaryButton
                size="sm"
                icon="archive"
                onClick={() => handleStatusClick('archived')}
              >
                Archive
              </SecondaryButton>
            </div>
            <SecondaryButton
              size="sm"
              icon="refresh"
              onClick={() => {
                onClose();
                onRegenerate(resource.resourceTypeId);
              }}
            >
              Regenerate
            </SecondaryButton>
          </div>
        </div>
      </div>
    </div>
  );
};
