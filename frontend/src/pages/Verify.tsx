import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { FileText, Image as ImageIcon, Link2, RotateCcw, ShieldCheck, Upload, X } from 'lucide-react';
import type { VerificationResult } from '../types';
import { api, addToDemoHistory, ApiError } from '../services/api';
import { demoForInput } from '../data/demo';
import { formatBytes, isValidHttpUrl } from '../utils/format';
import { LoadingStages } from '../components/LoadingStages';
import { ResultView } from '../components/ResultView';
import { ErrorBanner, NoticeBanner } from '../components/ui';

type Tab = 'url' | 'text' | 'image';

const TABS: Array<{ id: Tab; label: string; icon: typeof Link2 }> = [
  { id: 'url', label: 'Article URL', icon: Link2 },
  { id: 'text', label: 'Text / Claim', icon: FileText },
  { id: 'image', label: 'Image', icon: ImageIcon },
];

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface Props {
  fallbackMode: boolean;
  initialResult: VerificationResult | null;
  onResult: (result: VerificationResult) => void;
}

export function Verify({ fallbackMode, initialResult, onResult }: Props) {
  const [tab, setTab] = useState<Tab>('url');
  const [url, setUrl] = useState('');
  const [text, setText] = useState('');
  const [imageText, setImageText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [result, setResult] = useState<VerificationResult | null>(initialResult);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const acceptFile = (candidate: File | undefined) => {
    setError('');
    if (!candidate) return;
    if (!ACCEPTED_TYPES.includes(candidate.type)) {
      setError(
        `Unsupported image type “${candidate.type || 'unknown'}”. Please upload a JPG, PNG, or WEBP image.`,
      );
      return;
    }
    if (candidate.size > MAX_IMAGE_BYTES) {
      setError(
        `That image is ${formatBytes(candidate.size)} — larger than the 10 MB limit. Please upload a smaller file.`,
      );
      return;
    }
    setFile(candidate);
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(candidate);
    });
  };

  const clearFile = () => {
    setFile(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    acceptFile(e.dataTransfer.files?.[0]);
  };

  const run = async () => {
    setError('');
    setNotice('');

    if (tab === 'url' && !isValidHttpUrl(url)) {
      setError('That doesn’t look like a valid URL. Paste a full article link starting with http:// or https://.');
      return;
    }
    if (tab === 'text' && text.trim().length < 10) {
      setError('Please enter a headline, claim, or article text of at least 10 characters to verify.');
      return;
    }
    if (tab === 'image' && !file) {
      setError('Please choose or drop an image (JPG, PNG, or WEBP) before analyzing.');
      return;
    }

    setLoading(true);
    setResult(null);
    const seed = tab === 'url' ? url : tab === 'text' ? text : imageText;

    // Offline-fallback toggle: clearly-labeled sample data, after a short staged pause.
    if (fallbackMode) {
      await new Promise((resolve) => window.setTimeout(resolve, 2600));
      const demo = demoForInput(tab, seed);
      addToDemoHistory(demo);
      setResult(demo);
      onResult(demo);
      setNotice('Offline fallback is on, so this is a sample “Demo Analysis” — not a real verification of your input. Turn it off in Settings for live checks.');
      setLoading(false);
      return;
    }

    try {
      const response =
        tab === 'url'
          ? await api.verifyUrl(url.trim())
          : tab === 'text'
            ? await api.verifyText(text.trim())
            : await api.verifyImage(file as File, imageText);
      setResult(response);
      onResult(response);
      if (response.demo) {
        addToDemoHistory(response);
        setNotice('Live AI is not configured on the backend yet, so it returned the offline fallback analysis (sample data), labeled as such below.');
      }
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Something went wrong.';
      const isUnavailable =
        err instanceof ApiError && (err.status === 0 || err.status >= 500);
      if (isUnavailable) {
        // API unreachable: fall back to clearly-labeled offline sample data.
        const demo = demoForInput(tab, seed);
        addToDemoHistory(demo);
        setResult(demo);
        onResult(demo);
        setNotice(
          `API unavailable — showing a clearly-labeled offline fallback analysis instead of a live verdict. (${message})`,
        );
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setResult(null);
    setError('');
    setNotice('');
    setUrl('');
    setText('');
    setImageText('');
    clearFile();
  };

  return (
    <div className="mx-auto max-w-5xl animate-fade-in px-4 py-10 sm:px-6">
      <header className="mb-8 text-center">
        <span className="chip !border-sky-500/40 !bg-sky-500/10 !text-sky-400">
          <ShieldCheck size={13} aria-hidden /> Verification dashboard
        </span>
        <h1 className="mt-4 text-4xl font-black tracking-tight">
          Verify a <span className="gradient-text">story</span>
        </h1>
        <p className="muted mx-auto mt-3 max-w-xl leading-relaxed">
          Submit an article URL, a claim, or a screenshot. VeritasAI extracts the claims, checks
          the evidence, and explains its verdict.
        </p>
        {fallbackMode ? (
          <p className="mx-auto mt-4 inline-flex rounded-full border border-violet-400/50 bg-violet-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-violet-400">
            Offline fallback — sample results only
          </p>
        ) : null}
      </header>

      <div className="glass rounded-3xl p-5 sm:p-7">
        <div role="tablist" aria-label="Verification input type" className="glass-soft grid grid-cols-3 gap-1 rounded-2xl p-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              onClick={() => {
                setTab(id);
                setError('');
              }}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                tab === id
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-glow'
                  : 'muted hover:text-sky-400'
              }`}
            >
              <Icon size={16} aria-hidden />
              <span className="hidden sm:inline">{label}</span>
              <span className="sm:hidden">{label.split(' ')[0]}</span>
            </button>
          ))}
        </div>

        <div className="mt-6 space-y-4">
          {tab === 'url' ? (
            <div role="tabpanel" id="panel-url" aria-labelledby="tab-url">
              <label htmlFor="verify-url" className="mb-1.5 block text-sm font-semibold">
                Article URL
              </label>
              <input
                id="verify-url"
                type="url"
                inputMode="url"
                placeholder="https://example.com/news/story-to-check"
                value={url}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !loading) void run();
                }}
                className="input-field !py-3.5"
              />
              <p className="muted mt-2 text-xs">
                We fetch the article, detect its claims, and assess each one against the evidence.
              </p>
            </div>
          ) : null}

          {tab === 'text' ? (
            <div role="tabpanel" id="panel-text" aria-labelledby="tab-text">
              <label htmlFor="verify-text" className="mb-1.5 block text-sm font-semibold">
                Headline, claim, or article text
              </label>
              <textarea
                id="verify-text"
                rows={6}
                placeholder="Paste the headline, viral claim, forwarded message, or article text you want checked…"
                value={text}
                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value)}
                className="input-field resize-y leading-relaxed"
              />
              <p className="muted mt-2 flex justify-between text-xs">
                <span>Longer context usually means a sharper verdict.</span>
                <span>{text.trim().length} characters</span>
              </p>
            </div>
          ) : null}

          {tab === 'image' ? (
            <div role="tabpanel" id="panel-image" aria-labelledby="tab-image" className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={`rounded-3xl border-2 border-dashed px-6 py-10 text-center transition ${
                  dragging ? 'border-sky-400 bg-sky-500/10' : ''
                }`}
                style={dragging ? undefined : { borderColor: 'var(--border)' }}
              >
                {preview && file ? (
                  <div className="animate-fade-in">
                    <img
                      src={preview}
                      alt={`Preview of ${file.name}`}
                      className="mx-auto max-h-64 rounded-2xl object-contain shadow-card"
                    />
                    <p className="mt-4 text-sm font-semibold">{file.name}</p>
                    <p className="muted text-xs">
                      {file.type} · {formatBytes(file.size)}
                    </p>
                    <button type="button" onClick={clearFile} className="btn-ghost mt-4 !px-4 !py-2 !text-xs">
                      <X size={14} aria-hidden /> Remove image
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600/25 to-cyan-500/25 text-sky-400">
                      <Upload size={26} aria-hidden />
                    </span>
                    <p className="font-bold">Drag &amp; drop a screenshot or image</p>
                    <p className="muted mt-1 text-sm">JPG, PNG, or WEBP · up to 10 MB</p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="btn-ghost mt-5"
                    >
                      <ImageIcon size={16} aria-hidden /> Choose image
                    </button>
                  </>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  className="sr-only"
                  aria-label="Upload an image to analyze"
                  onChange={(e: ChangeEvent<HTMLInputElement>) => acceptFile(e.target.files?.[0])}
                />
              </div>
              <div>
                <label htmlFor="verify-image-text" className="mb-1.5 block text-sm font-semibold">
                  Context <span className="muted font-normal">(optional)</span>
                </label>
                <input
                  id="verify-image-text"
                  type="text"
                  placeholder="e.g. Forwarded on WhatsApp claiming prices rose 300%"
                  value={imageText}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => setImageText(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
          ) : null}

          {error ? <ErrorBanner message={error} /> : null}

          <div className="flex flex-wrap gap-3 pt-1">
            <button type="button" onClick={() => void run()} disabled={loading} className="btn-primary flex-1 !py-3.5 !text-base sm:flex-none sm:!px-8">
              <ShieldCheck size={18} aria-hidden />
              {loading
                ? 'Verifying…'
                : tab === 'url'
                  ? 'Analyze Article'
                  : tab === 'text'
                    ? 'Verify Claim'
                    : 'Analyze Image'}
            </button>
            {result ? (
              <button type="button" onClick={reset} className="btn-ghost !py-3.5">
                <RotateCcw size={16} aria-hidden /> New verification
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-8 space-y-4">
        {notice && !loading ? <NoticeBanner>{notice}</NoticeBanner> : null}
        {loading ? <LoadingStages /> : null}
        {!loading && result ? <ResultView result={result} /> : null}
      </div>
    </div>
  );
}
