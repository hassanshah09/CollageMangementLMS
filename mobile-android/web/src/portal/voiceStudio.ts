import { esc } from './renderViews';

export type VoiceStudioMode = 'english' | 'urdu';

export interface VoiceStudioPreset {
  id: string;
  label: string;
  instruction: string;
  targetMode?: VoiceStudioMode;
}

export const VOICE_STUDIO_PRESETS: VoiceStudioPreset[] = [
  {
    id: 'pro-en',
    label: 'Professional English',
    instruction: 'Translate this into clear, grammatically correct, professional English. Never use Roman Urdu.',
    targetMode: 'english',
  },
  {
    id: 'grammar',
    label: 'Fix Grammar',
    instruction: 'Correct grammar, punctuation, and sentence structure while keeping the exact meaning.',
    targetMode: 'english',
  },
  {
    id: 'academic',
    label: 'Formal Academic',
    instruction: 'Rewrite this in formal academic English suitable for school reports, notices, or exam instructions.',
    targetMode: 'english',
  },
  {
    id: 'simplify',
    label: 'Simplify',
    instruction: 'Make this explanation simpler and easier for students to understand.',
    targetMode: 'english',
  },
  {
    id: 'summarize',
    label: 'Summarize',
    instruction: 'Summarize the main message concisely in 2 to 4 clear sentences.',
  },
  {
    id: 'proper-ur',
    label: 'Proper Urdu',
    instruction: 'Translate and rewrite this into natural, fluent Pakistani Urdu script only (no Roman Urdu or Devanagari).',
    targetMode: 'urdu',
  },
  {
    id: 'keypoints',
    label: 'Key Points',
    instruction: 'Extract the most important points as clean bullet items.',
  },
  {
    id: 'rewrite-acad',
    label: 'Academic Rewrite',
    instruction: 'Rewrite this clearly in a polished, structured academic style.',
  },
];

interface StudioState {
  mode: VoiceStudioMode;
  instruction: string;
  originalText: string;
  outputText: string;
  detectedLanguage: string;
  showOriginal: boolean;
  recording: boolean;
  paused: boolean;
  busy: boolean;
  statusMsg: string;
  errorMsg: string;
  warningMsg: string;
  keyPoints: string[];
  audioUrl: string | null;
}

const studioState: StudioState = {
  mode: 'english',
  instruction: VOICE_STUDIO_PRESETS[0].instruction,
  originalText: '',
  outputText: '',
  detectedLanguage: '',
  showOriginal: false,
  recording: false,
  paused: false,
  busy: false,
  statusMsg: '',
  errorMsg: '',
  warningMsg: '',
  keyPoints: [],
  audioUrl: null,
};

let activeRec: any = null;
let mediaRecorder: MediaRecorder | null = null;
let mediaStream: MediaStream | null = null;
let audioChunks: BlobPart[] = [];

function langBadgeLabel(code: string): string {
  switch (code) {
    case 'urdu_script':
      return 'Detected: Urdu Script';
    case 'roman_urdu':
      return 'Detected: Roman Urdu';
    case 'english':
      return 'Detected: English';
    case 'mixed':
      return 'Detected: Mixed Urdu + English';
    default:
      return '';
  }
}

export function renderVoiceStudioHtml(opts?: { compact?: boolean; title?: string; subtitle?: string }): string {
  const title = opts?.title || 'Smart Voice & AI Instruction Studio';
  const subtitle =
    opts?.subtitle ||
    'Speak or type in Urdu, Roman Urdu, or English — English mode always translates to proper professional English (never Roman Urdu).';
  const badge = langBadgeLabel(studioState.detectedLanguage);
  const canSubmit = Boolean(studioState.outputText.trim() || studioState.originalText.trim());

  return `
    <div id="markit-voice-studio" class="rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
      <div class="px-5 py-4 bg-gradient-to-r from-[#081A42] to-[#0B1F4B] text-white flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="font-display text-base font-bold tracking-tight">${esc(title)}</h3>
            <span class="px-2 py-0.5 rounded bg-[#FFBA05] text-[#081A42] text-[10px] font-extrabold uppercase">AI Translation</span>
          </div>
          <p class="text-[11px] text-slate-200/90 mt-0.5">${esc(subtitle)}</p>
        </div>

        <div class="flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/15" role="group" aria-label="Output language">
          <button type="button" data-vs-mode="english" class="h-8 px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
            studioState.mode === 'english'
              ? 'bg-[#FFBA05] text-[#081A42]'
              : 'text-white/85 hover:text-white'
          }">English</button>
          <button type="button" data-vs-mode="urdu" class="h-8 px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
            studioState.mode === 'urdu'
              ? 'bg-[#FFBA05] text-[#081A42]'
              : 'text-white/85 hover:text-white'
          }">Urdu</button>
        </div>
      </div>

      <div class="p-4 sm:p-5 space-y-4">
        <div class="rounded-xl bg-[#F1F5F9] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 p-3.5 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <label for="vs-instruction-input" class="text-xs font-extrabold text-[#081A42] dark:text-[#FFBA05] uppercase tracking-wide">AI Instruction Box</label>
            <span class="text-[11px] text-[#64748B] dark:text-slate-400">Tell AI how to translate or rewrite your speech</span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${VOICE_STUDIO_PRESETS.map(
              (p) => `
              <button type="button" data-vs-preset="${esc(p.id)}" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                studioState.instruction.trim() === p.instruction.trim()
                  ? 'bg-[#081A42] text-white border-[#081A42]'
                  : 'bg-white dark:bg-slate-900 text-[#081A42] dark:text-slate-200 border-[#E2E8F0] dark:border-slate-700 hover:border-[#FFBA05]'
              }">${esc(p.label)}</button>`,
            ).join('')}
          </div>
          <input id="vs-instruction-input" type="text" value="${esc(studioState.instruction)}" placeholder="e.g. Translate this into professional English and extract key points..." class="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:border-[#FFBA05] focus:outline-none" />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          ${
            !studioState.recording
              ? `<button type="button" data-vs-action="start" class="h-10 px-4 rounded-xl bg-[#081A42] hover:bg-[#0B1F4B] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
                  <span class="w-2.5 h-2.5 rounded-full bg-[#FFBA05]"></span>
                  Start Recording
                </button>`
              : `<button type="button" data-vs-action="pause" class="h-10 px-4 rounded-xl bg-[#FFBA05] hover:bg-[#D4BA6C] text-[#081A42] text-xs font-bold cursor-pointer">
                  ${studioState.paused ? 'Resume' : 'Pause'}
                </button>
                <button type="button" data-vs-action="stop" class="h-10 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer">
                  Stop Recording
                </button>
                <span class="text-xs font-semibold ${studioState.paused ? 'text-amber-600' : 'text-red-600'}">
                  ${studioState.paused ? 'Paused' : 'Listening live…'}
                </span>`
          }
          <button type="button" data-vs-action="process" ${studioState.busy ? 'disabled' : ''} class="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer">
            ${studioState.busy ? 'Translating…' : studioState.mode === 'english' ? 'Translate to Proper English' : 'Translate to Proper Urdu'}
          </button>
          ${badge ? `<span class="px-2.5 py-1 rounded-lg bg-[#081A42]/10 dark:bg-[#FFBA05]/15 text-[#081A42] dark:text-[#FFBA05] text-[11px] font-bold">${esc(badge)}</span>` : ''}
        </div>

        ${
          studioState.errorMsg
            ? `<div role="alert" class="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 font-medium">${esc(studioState.errorMsg)}</div>`
            : ''
        }
        ${
          studioState.warningMsg
            ? `<div class="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 font-medium">${esc(studioState.warningMsg)}</div>`
            : ''
        }
        ${
          studioState.statusMsg
            ? `<div class="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 font-medium">${esc(studioState.statusMsg)}</div>`
            : ''
        }

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <label for="vs-original-input" class="text-xs font-bold text-slate-700 dark:text-slate-200">Voice / Typed Input (Urdu, Roman Urdu, or English)</label>
              <button type="button" data-vs-action="toggle-original" class="text-[11px] font-semibold text-[#081A42] dark:text-[#FFBA05] hover:underline cursor-pointer">
                ${studioState.showOriginal ? 'Hide original note' : 'View original'}
              </button>
            </div>
            <textarea id="vs-original-input" rows="5" dir="auto" placeholder="Speak with the mic or type here, e.g. 'Kal mujhe assignment submit karni hai.' or 'آپ کیسے ہیں؟'" class="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white leading-relaxed focus:border-[#FFBA05] focus:outline-none">${esc(studioState.originalText)}</textarea>
            ${
              studioState.audioUrl
                ? `<div class="pt-1 flex items-center gap-2">
                    <span class="text-[11px] font-semibold text-[#64748B]">Audio playback:</span>
                    <audio controls src="${esc(studioState.audioUrl)}" class="h-8 max-w-full"></audio>
                  </div>`
                : ''
            }
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <label for="vs-output-input" class="text-xs font-bold text-[#081A42] dark:text-[#FFBA05]">
                ${studioState.mode === 'english' ? 'Final English Output (Editable)' : 'Final Urdu Script Output (Editable)'}
              </label>
              <span class="text-[10px] font-semibold text-[#64748B]">${studioState.mode === 'english' ? 'Never Roman Urdu' : 'Urdu Script Only'}</span>
            </div>
            <textarea id="vs-output-input" rows="5" dir="${studioState.mode === 'urdu' ? 'rtl' : 'ltr'}" placeholder="${
              studioState.mode === 'english'
                ? 'Proper, grammatically correct English will appear here…'
                : 'مکمل اور درست اردو یہاں ظاہر ہوگی۔۔۔'
            }" class="w-full p-3 rounded-xl border-2 border-[#081A42]/20 dark:border-[#D4BA6C]/40 bg-[#F1F5F9]/60 dark:bg-slate-950 text-sm text-slate-900 dark:text-white leading-relaxed focus:border-[#FFBA05] focus:outline-none">${esc(studioState.outputText)}</textarea>
          </div>
        </div>

        ${
          studioState.showOriginal && studioState.originalText.trim()
            ? `<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 text-xs">
                <strong class="block text-[#081A42] dark:text-[#FFBA05] mb-1">Original Input Reference:</strong>
                <p dir="auto" class="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">${esc(studioState.originalText)}</p>
              </div>`
            : ''
        }

        ${
          studioState.keyPoints.length > 0
            ? `<div class="p-3 rounded-xl bg-[#081A42]/5 dark:bg-[#0B1F4B]/50 border border-[#D4BA6C]/40 text-xs space-y-1">
                <strong class="text-[#081A42] dark:text-[#FFBA05]">Key Points:</strong>
                <ul class="list-disc pl-5 space-y-0.5 text-slate-700 dark:text-slate-200" dir="${studioState.mode === 'urdu' ? 'rtl' : 'ltr'}">
                  ${studioState.keyPoints.map((k) => `<li>${esc(k)}</li>`).join('')}
                </ul>
              </div>`
            : ''
        }

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" data-vs-action="copy" ${!canSubmit ? 'disabled' : ''} class="h-9 px-3.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-50 cursor-pointer">Copy Text</button>
            <button type="button" data-vs-action="clear" class="h-9 px-3.5 rounded-xl border border-red-200 dark:border-red-900/60 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer">Clear</button>
          </div>
          <button type="button" data-vs-action="submit" ${!canSubmit ? 'disabled' : ''} class="h-9 px-4 rounded-xl bg-[#FFBA05] hover:bg-[#D4BA6C] disabled:opacity-50 text-[#081A42] text-xs font-extrabold cursor-pointer">
            Use / Insert Output
          </button>
        </div>
      </div>
    </div>
  `;
}

function stopMediaStream() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    try {
      mediaRecorder.stop();
    } catch {
      // ignore
    }
  }
  mediaRecorder = null;
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
}

export function bindVoiceStudio(opts: {
  api: (url: string, init?: RequestInit) => Promise<{ ok: boolean; data?: any }>;
  rerender: () => void;
  toast: (msg: string) => void;
  onSubmitOutput?: (text: string, mode: VoiceStudioMode) => void;
}): void {
  const root = document.getElementById('markit-voice-studio');
  if (!root) return;

  const instrInput = document.getElementById('vs-instruction-input') as HTMLInputElement | null;
  const origInput = document.getElementById('vs-original-input') as HTMLTextAreaElement | null;
  const outInput = document.getElementById('vs-output-input') as HTMLTextAreaElement | null;

  if (instrInput) instrInput.oninput = () => { studioState.instruction = instrInput.value; };
  if (origInput) origInput.oninput = () => { studioState.originalText = origInput.value; };
  if (outInput) outInput.oninput = () => { studioState.outputText = outInput.value; };

  const runProcess = async () => {
    const text = (studioState.originalText || '').trim();
    if (!text) {
      studioState.errorMsg = 'Speak or type some text before translating.';
      opts.rerender();
      return;
    }
    studioState.busy = true;
    studioState.errorMsg = '';
    studioState.warningMsg = '';
    studioState.statusMsg = '';
    opts.rerender();

    try {
      const res = await opts.api('/api/voice/process', {
        method: 'POST',
        body: JSON.stringify({
          text,
          mode: studioState.mode,
          instruction: studioState.instruction.trim() || undefined,
          formatAsBullets: false,
        }),
      });
      studioState.busy = false;
      if (res.ok && res.data?.ok) {
        studioState.outputText = String(res.data.processedText || '').trim();
        studioState.detectedLanguage = String(res.data.detectedLanguage || '');
        studioState.keyPoints = Array.isArray(res.data.keyPoints) ? res.data.keyPoints : [];
        studioState.warningMsg = res.data.warning || '';
        studioState.statusMsg =
          studioState.mode === 'english'
            ? 'Translated into proper English. You can edit or copy it below.'
            : 'Translated into natural Urdu script. You can edit or copy it below.';
      } else {
        studioState.detectedLanguage = String(res.data?.detectedLanguage || '');
        studioState.errorMsg =
          res.data?.error || 'Translation could not be completed. Please try again.';
      }
    } catch {
      studioState.busy = false;
      studioState.errorMsg = 'Network error while reaching the AI translation service.';
    }
    opts.rerender();
  };

  root.querySelectorAll<HTMLElement>('[data-vs-mode]').forEach((btn) => {
    btn.onclick = () => {
      const next = btn.dataset.vsMode === 'urdu' ? 'urdu' : 'english';
      if (next === studioState.mode) return;
      studioState.mode = next;
      // Keep default instruction aligned with mode
      if (next === 'urdu' && /english/i.test(studioState.instruction)) {
        studioState.instruction = VOICE_STUDIO_PRESETS.find((p) => p.id === 'proper-ur')?.instruction || '';
      } else if (next === 'english' && /urdu/i.test(studioState.instruction)) {
        studioState.instruction = VOICE_STUDIO_PRESETS[0].instruction;
      }
      studioState.errorMsg = '';
      studioState.warningMsg = '';
      studioState.statusMsg = '';
      opts.rerender();
      if (studioState.originalText.trim()) {
        void runProcess();
      }
    };
  });

  root.querySelectorAll<HTMLElement>('[data-vs-preset]').forEach((btn) => {
    btn.onclick = () => {
      const preset = VOICE_STUDIO_PRESETS.find((p) => p.id === btn.dataset.vsPreset);
      if (!preset) return;
      studioState.instruction = preset.instruction;
      if (preset.targetMode) studioState.mode = preset.targetMode;
      opts.rerender();
    };
  });

  root.querySelectorAll<HTMLElement>('[data-vs-action]').forEach((btn) => {
    btn.onclick = async () => {
      const action = btn.dataset.vsAction;
      if (action === 'toggle-original') {
        studioState.showOriginal = !studioState.showOriginal;
        opts.rerender();
        return;
      }
      if (action === 'clear') {
        if (activeRec) {
          try { activeRec.stop(); } catch { /* ignore */ }
          activeRec = null;
        }
        stopMediaStream();
        if (studioState.audioUrl) {
          URL.revokeObjectURL(studioState.audioUrl);
          studioState.audioUrl = null;
        }
        studioState.recording = false;
        studioState.paused = false;
        studioState.originalText = '';
        studioState.outputText = '';
        studioState.detectedLanguage = '';
        studioState.keyPoints = [];
        studioState.errorMsg = '';
        studioState.warningMsg = '';
        studioState.statusMsg = '';
        opts.rerender();
        return;
      }
      if (action === 'copy') {
        const text = studioState.outputText.trim() || studioState.originalText.trim();
        if (!text) return;
        try {
          await navigator.clipboard.writeText(text);
          opts.toast('Copied to clipboard!');
        } catch {
          opts.toast('Could not copy automatically — select the text manually.');
        }
        return;
      }
      if (action === 'submit') {
        const finalTxt = studioState.outputText.trim() || studioState.originalText.trim();
        if (!finalTxt) return;
        if (opts.onSubmitOutput) {
          opts.onSubmitOutput(finalTxt, studioState.mode);
        } else {
          try {
            await navigator.clipboard.writeText(finalTxt);
          } catch { /* ignore */ }
          opts.toast('Final text ready and copied to clipboard!');
        }
        return;
      }
      if (action === 'process') {
        await runProcess();
        return;
      }
      if (action === 'pause') {
        studioState.paused = !studioState.paused;
        if (mediaRecorder) {
          try {
            if (studioState.paused && mediaRecorder.state === 'recording') mediaRecorder.pause();
            if (!studioState.paused && mediaRecorder.state === 'paused') mediaRecorder.resume();
          } catch { /* ignore */ }
        }
        if (studioState.paused && activeRec) {
          try { activeRec.stop(); } catch { /* ignore */ }
        } else if (!studioState.paused && activeRec) {
          try { activeRec.start(); } catch { /* ignore */ }
        }
        opts.rerender();
        return;
      }
      if (action === 'stop') {
        studioState.recording = false;
        studioState.paused = false;
        if (activeRec) {
          try { activeRec.stop(); } catch { /* ignore */ }
          activeRec = null;
        }
        stopMediaStream();
        opts.rerender();
        if (studioState.originalText.trim()) {
          void runProcess();
        }
        return;
      }
      if (action === 'start') {
        const SpeechRec =
          (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;
        if (!SpeechRec) {
          studioState.errorMsg =
            'Live speech recognition is not supported in this browser. You can type or paste Urdu, Roman Urdu, or English directly above.';
          opts.rerender();
          return;
        }
        studioState.errorMsg = '';
        studioState.warningMsg = '';
        studioState.statusMsg = '';

        // Optional MediaRecorder for audio playback preview
        if (navigator.mediaDevices?.getUserMedia) {
          try {
            mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            audioChunks = [];
            mediaRecorder = new MediaRecorder(mediaStream);
            mediaRecorder.ondataavailable = (ev) => {
              if (ev.data && ev.data.size > 0) audioChunks.push(ev.data);
            };
            mediaRecorder.onstop = () => {
              if (audioChunks.length > 0) {
                if (studioState.audioUrl) URL.revokeObjectURL(studioState.audioUrl);
                const blob = new Blob(audioChunks, { type: mediaRecorder?.mimeType || 'audio/webm' });
                studioState.audioUrl = URL.createObjectURL(blob);
                opts.rerender();
              }
            };
            mediaRecorder.start();
          } catch (err) {
            const msg = err instanceof Error ? err.message : '';
            if (/denied|permission/i.test(msg)) {
              studioState.errorMsg = 'Microphone permission was denied. Please allow microphone access in your browser/device settings.';
              opts.rerender();
              return;
            }
          }
        }

        try {
          const rec = new SpeechRec();
          // Recognize in Urdu Pakistan when speaking Urdu so Urdu script is captured cleanly; auto-translates to English in English mode!
          rec.lang = 'ur-PK';
          rec.continuous = true;
          rec.interimResults = true;
          const base = studioState.originalText.trim();
          rec.onresult = (ev: any) => {
            if (studioState.paused) return;
            let live = '';
            for (let i = 0; i < ev.results.length; i++) {
              const t = ev.results[i][0]?.transcript?.trim();
              if (t) live += (live ? ' ' : '') + t;
            }
            studioState.originalText = [base, live].filter(Boolean).join(' ');
            const el = document.getElementById('vs-original-input') as HTMLTextAreaElement | null;
            if (el) el.value = studioState.originalText;
          };
          rec.onerror = (ev: any) => {
            if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
              studioState.errorMsg = 'Microphone permission denied. Please enable microphone access and try again.';
            } else if (ev?.error === 'no-speech') {
              studioState.warningMsg = 'No speech detected — try speaking closer to the microphone.';
            }
            studioState.recording = false;
            studioState.paused = false;
            stopMediaStream();
            opts.rerender();
          };
          rec.onend = () => {
            if (studioState.recording && studioState.paused) return;
            const wasActive = studioState.recording;
            studioState.recording = false;
            activeRec = null;
            stopMediaStream();
            if (wasActive && studioState.originalText.trim()) {
              void runProcess();
            } else {
              opts.rerender();
            }
          };
          activeRec = rec;
          studioState.recording = true;
          studioState.paused = false;
          rec.start();
          opts.rerender();
        } catch {
          studioState.recording = false;
          stopMediaStream();
          studioState.errorMsg = 'Could not start the microphone. Check browser permissions.';
          opts.rerender();
        }
      }
    };
  });
}
