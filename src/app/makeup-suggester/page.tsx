'use client';
import { useState } from 'react';
import { Mic, MicOff, Volume2, Camera, Sparkles, ArrowLeft, ShoppingBag, RefreshCw, ThumbsUp, ThumbsDown } from 'lucide-react';
import { api, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Notice, useToast } from '@/components/ui';

const OCCASIONS = ['daily', 'office', 'wedding', 'party', 'festival', 'date'] as const;
const STYLES = ['natural', 'glam', 'bold', 'minimal', 'traditional'] as const;
const UNDERTONES = ['cool', 'neutral', 'warm', 'olive'] as const;
const SKIN_TYPES = ['normal', 'dry', 'oily', 'combination', 'sensitive'] as const;
const DEPTH_SWATCHES = [
  { depth: 2, label: 'Fair', hex: '#F6DFD2' },
  { depth: 4, label: 'Light-Med', hex: '#E8C3A9' },
  { depth: 6, label: 'Medium', hex: '#C8926E' },
  { depth: 8, label: 'Deep', hex: '#8F583B' },
  { depth: 10, label: 'Rich', hex: '#5A3222' },
];

export default function MakeupSuggesterPage() {
  const { setCartCount } = useAuth();
  const toast = useToast();

  // Wizard state (1..5)
  const [step, setStep] = useState(1);
  const [occasion, setOccasion] = useState<(typeof OCCASIONS)[number]>('daily');
  const [lookStyle, setLookStyle] = useState<(typeof STYLES)[number]>('natural');
  const [depth, setDepth] = useState(5);
  const [undertone, setUndertone] = useState<(typeof UNDERTONES)[number]>('neutral');
  const [skinType, setSkinType] = useState<(typeof SKIN_TYPES)[number]>('normal');
  const [avoidText, setAvoidText] = useState('');
  const [fragranceFree, setFragranceFree] = useState(false);
  const [vegan, setVegan] = useState(false);
  const [budgetMax, setBudgetMax] = useState('');
  const [note, setNote] = useState('');

  // Voice + Chat + Photo/Video state
  const [listening, setListening] = useState(false);
  const [chatPrompt, setChatPrompt] = useState('');
  const [mediaPreview, setMediaPreview] = useState<{ url: string; type: 'image' | 'video'; name: string } | null>(null);

  // Result state
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);

  function speakText(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1;
    window.speechSynthesis.speak(u);
  }

  function startVoice() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      toast('Voice recognition is not supported in this browser. Try Chrome or Edge.', 'bad');
      return;
    }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (ev: any) => {
      const transcript = ev.results?.[0]?.[0]?.transcript ?? '';
      setChatPrompt(transcript);
      setNote(transcript.slice(0, 200));
      // Auto-detect keywords
      const lower = transcript.toLowerCase();
      for (const o of OCCASIONS) if (lower.includes(o)) setOccasion(o);
      for (const st of STYLES) if (lower.includes(st)) setLookStyle(st);
      for (const sk of SKIN_TYPES) if (lower.includes(sk)) setSkinType(sk);
      setListening(false);
      generate(transcript);
    };
    rec.onerror = () => {
      setListening(false);
      toast('Could not hear clearly. Please try again.', 'bad');
    };
    rec.onend = () => setListening(false);
    rec.start();
  }

  function handleMedia(file?: File) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const isVideo = file.type.startsWith('video/');
    setMediaPreview({ url, type: isVideo ? 'video' : 'image', name: file.name });
    toast(`${isVideo ? 'Video' : 'Photo'} attached for look matching`);
  }

  async function generate(customNote?: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const avoidIngredients = avoidText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const data = await api('/ai/makeup-suggestions', {
        body: {
          occasion,
          lookStyle,
          depth,
          undertone,
          skinType,
          avoidIngredients,
          fragranceFree,
          vegan,
          budgetMax: budgetMax ? Number(budgetMax) : undefined,
          note: (customNote ?? (chatPrompt || note)).slice(0, 200) || undefined,
          mediaHint: mediaPreview ? `${mediaPreview.type}:${mediaPreview.name}` : undefined,
        },
      });
      setResult(data);
      speakText(`${data.lookName}. ${data.summary}`);
    } catch (e) {
      toast(errMsg(e), 'bad');
    } finally {
      setBusy(false);
    }
  }

  async function addToCart(product: any) {
    if (!product?.listingId || !product?.variantId) {
      toast('Please select a shade on the product page', 'bad');
      return;
    }
    try {
      const c = await api('/cart/items', { body: { listingId: product.listingId, variantId: product.variantId, qty: 1 } });
      setCartCount(c.itemCount ?? 1);
      toast(`${product.name} added to bag`);
    } catch (e) {
      toast(errMsg(e), 'bad');
    }
  }

  async function addFullLook() {
    const picks = (result?.steps ?? []).map((s: any) => s.product).filter(Boolean);
    if (!picks.length) return;
    let added = 0;
    for (const p of picks) {
      if (p.listingId && p.variantId) {
        try {
          const c = await api('/cart/items', { body: { listingId: p.listingId, variantId: p.variantId, qty: 1 } });
          setCartCount(c.itemCount ?? added + 1);
          added++;
        } catch {
          // continue
        }
      }
    }
    toast(`Added ${added} product${added === 1 ? '' : 's'} to your bag`);
  }

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-plum">Darpana Makeup Studio</p>
        <h1 className="text-3xl sm:text-4xl font-serif text-[#3A0A1F]">AI Makeup Suggester</h1>
        <p className="text-sm text-muted">
          Speak, chat, upload a photo/video, or answer 5 quick questions to get a personalised look picked only from Darpana’s approved, in-stock catalogue.
        </p>
      </div>

      {/* Gemini-style Voice + Chat + Photo/Video Bar */}
      <div className="card p-4 space-y-3 border-l-4 border-plum">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            className="input flex-1"
            placeholder="Ask by voice or text (e.g. 'Glam wedding look for oily skin under ₹1500')…"
            value={chatPrompt}
            onChange={(e) => setChatPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && generate(chatPrompt)}
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={startVoice}
              className={`btn-ghost btn-sm ${listening ? 'bg-plum text-white border-plum' : ''}`}
              aria-label="Voice input"
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              <span>{listening ? 'Listening…' : 'Speak'}</span>
            </button>
            <label className="btn-ghost btn-sm cursor-pointer">
              <Camera className="h-4 w-4" />
              <span>Photo/Video</span>
              <input
                type="file"
                accept="image/*,video/*"
                capture="user"
                className="hidden"
                onChange={(e) => handleMedia(e.target.files?.[0])}
              />
            </label>
            <button type="button" onClick={() => generate(chatPrompt)} disabled={busy} className="btn-primary btn-sm">
              <Sparkles className="h-4 w-4" />
              <span>{busy ? 'Creating…' : 'Suggest'}</span>
            </button>
          </div>
        </div>
        {mediaPreview && (
          <div className="flex items-center gap-3 rounded-xl bg-ivory p-2.5">
            {mediaPreview.type === 'image' ? (
              <img src={mediaPreview.url} alt="Uploaded look" className="h-14 w-14 rounded-lg object-cover" />
            ) : (
              <video src={mediaPreview.url} className="h-14 w-20 rounded-lg object-cover" muted />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium truncate">{mediaPreview.name}</p>
              <p className="text-[11px] text-muted">Attached for look & shade matching</p>
            </div>
            <button type="button" onClick={() => setMediaPreview(null)} className="text-xs text-muted underline">
              Remove
            </button>
          </div>
        )}
      </div>

      {/* Guided 5-step Wizard */}
      {!result && (
        <div className="card p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Step {step} of 5</span>
            <div className="h-2 w-40 overflow-hidden rounded-full bg-ivory">
              <div className="h-full bg-plum transition-all" style={{ width: `${(step / 5) * 100}%` }} />
            </div>
          </div>

          {step === 1 && (
            <div className="space-y-3">
              <h2 className="text-xl font-serif">What’s the occasion?</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {OCCASIONS.map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setOccasion(o)}
                    className={`rounded-xl border px-4 py-3 text-sm font-medium capitalize transition ${
                      occasion === o ? 'border-plum bg-plum text-white' : 'border-line bg-white hover:border-plum/50'
                    }`}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <h2 className="text-xl font-serif">Choose your look style</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {STYLES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setLookStyle(st)}
                    className={`rounded-xl border px-4 py-3 text-sm font-medium capitalize transition ${
                      lookStyle === st ? 'border-plum bg-plum text-white' : 'border-line bg-white hover:border-plum/50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-xl font-serif">Skin tone, undertone & skin type</h2>
              <div>
                <p className="label">Skin tone depth</p>
                <div className="flex flex-wrap gap-2.5">
                  {DEPTH_SWATCHES.map((sw) => (
                    <button
                      key={sw.depth}
                      type="button"
                      onClick={() => setDepth(sw.depth)}
                      className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
                        depth === sw.depth ? 'border-plum ring-2 ring-plum/30' : 'border-line'
                      }`}
                    >
                      <span className="h-4 w-4 rounded-full border border-black/10" style={{ background: sw.hex }} />
                      {sw.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Undertone</label>
                  <select className="input capitalize" value={undertone} onChange={(e) => setUndertone(e.target.value as any)}>
                    {UNDERTONES.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Skin type</label>
                  <select className="input capitalize" value={skinType} onChange={(e) => setSkinType(e.target.value as any)}>
                    {SKIN_TYPES.map((sk) => (
                      <option key={sk} value={sk}>{sk}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-xl font-serif">Things to avoid & preferences</h2>
              <div>
                <label className="label">Ingredients to avoid (comma separated)</label>
                <input
                  className="input"
                  placeholder="e.g. fragrance, parabens, linalool"
                  value={avoidText}
                  onChange={(e) => setAvoidText(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="h-4 w-4 accent-[#5C0F2E]" checked={fragranceFree} onChange={(e) => setFragranceFree(e.target.checked)} />
                  Fragrance-free only
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="h-4 w-4 accent-[#5C0F2E]" checked={vegan} onChange={(e) => setVegan(e.target.checked)} />
                  Vegan only
                </label>
              </div>
              <div>
                <label className="label">Max budget per product (₹, optional)</label>
                <input className="input tnum" inputMode="numeric" placeholder="e.g. 1500" value={budgetMax} onChange={(e) => setBudgetMax(e.target.value)} />
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3">
              <h2 className="text-xl font-serif">Any extra note? (optional)</h2>
              <textarea
                className="input min-h-24"
                maxLength={200}
                placeholder="e.g. Wearing a maroon saree, want soft matte lips"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <p className="text-xs text-muted text-right">{note.length}/200</p>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1}
              className="btn-ghost btn-sm"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            {step < 5 ? (
              <button type="button" onClick={() => setStep((s) => s + 1)} className="btn-primary btn-sm">
                Next
              </button>
            ) : (
              <button type="button" onClick={() => generate()} disabled={busy} className="btn-primary btn-sm">
                {busy ? 'Creating your look…' : 'Create my look'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Result Screen */}
      {result && (
        <div className="space-y-5">
          <div className="card p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-plum">Your curated look</p>
                <h2 className="text-2xl sm:text-3xl font-serif">{result.lookName}</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => speakText(`${result.lookName}. ${result.summary}`)} className="btn-ghost btn-sm">
                  <Volume2 className="h-4 w-4" /> Speak
                </button>
                <button type="button" onClick={() => generate()} disabled={busy} className="btn-ghost btn-sm">
                  <RefreshCw className="h-4 w-4" /> Regenerate
                </button>
                <button type="button" onClick={addFullLook} className="btn-primary btn-sm">
                  <ShoppingBag className="h-4 w-4" /> Add full look
                </button>
              </div>
            </div>
            <p className="text-sm text-ink/85">{result.summary}</p>
            <Notice>{result.disclaimer}</Notice>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {(result.steps ?? []).map((st: any, idx: number) => (
              <div key={idx} className="card p-4 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <span className="inline-block rounded-full bg-plum-soft px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-plum">
                    {st.area}
                  </span>
                  <p className="text-sm font-medium">{st.instruction}</p>
                  <p className="text-xs text-muted">{st.whyItFits}</p>
                </div>
                {st.product && (
                  <div className="rounded-xl border border-line bg-ivory/60 p-3 flex items-center gap-3">
                    {st.product.image && (
                      <img src={st.product.image} alt={st.product.name} className="h-14 w-14 rounded-lg object-cover shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{st.product.name}</p>
                      <p className="text-xs text-muted truncate">{st.product.brand} · ₹{st.product.price}</p>
                      {st.shadeOptions?.length > 0 && (
                        <p className="text-[11px] text-plum truncate">Shades: {st.shadeOptions.join(', ')}</p>
                      )}
                    </div>
                    <button type="button" onClick={() => addToCart(st.product)} className="btn-primary btn-sm shrink-0">
                      Add
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={() => setResult(null)} className="btn-ghost btn-sm">
              ← Start over
            </button>
            <div className="flex items-center gap-2 text-xs text-muted">
              <span>Helpful?</span>
              <button type="button" onClick={() => setFeedback('up')} className={`p-1.5 rounded-full border ${feedback === 'up' ? 'bg-plum text-white border-plum' : 'border-line'}`}>
                <ThumbsUp className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => setFeedback('down')} className={`p-1.5 rounded-full border ${feedback === 'down' ? 'bg-plum text-white border-plum' : 'border-line'}`}>
                <ThumbsDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
