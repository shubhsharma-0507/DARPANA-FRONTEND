'use client';
import { useEffect, useState } from 'react';
import { Field, Notice, PageLoading, useToast } from '@/components/ui';
import { api, errMsg, fieldErr } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { uploadImage } from '@/lib/upload';
import { useFetch } from '@/lib/hooks';

const DOCS = [
  ['pan', 'PAN card'],
  ['gst', 'GST certificate'],
  ['address_proof', 'Address proof'],
  ['identity', 'Identity proof'],
  ['cancelled_cheque', 'Cancelled cheque'],
] as const;

type DocStatus = 'idle' | 'uploading' | 'uploaded' | 'failed';
interface DocState {
  status: DocStatus;
  progress: number;
  publicId?: string;
  fileName?: string;
  previewUrl?: string;
  error?: string;
  file?: File;
}

export default function Apply() {
  const { reload: reloadAuth, seller } = useAuth();
  const toast = useToast();
  const { data, loading } = useFetch<any>('/seller/profile');
  const [f, setF] = useState<any>({
    shopName: '', legalName: '', contactEmail: '', contactPhone: '',
    line1: '', city: '', state: '', pincode: '', gstin: '', pan: '',
    holder: '', accountLast4: '', ifsc: '', description: '', returnPolicy: '', shippingPolicy: '',
  });
  const [docStates, setDocStates] = useState<Record<string, DocState>>({});
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);

  useEffect(() => {
    const p = data?.profile;
    if (p) {
      setF((x: any) => ({
        ...x,
        shopName: p.shopName ?? '',
        legalName: p.legalName ?? '',
        contactEmail: p.contactEmail ?? '',
        contactPhone: p.contactPhone ?? '',
        line1: p.address?.line1 ?? '',
        city: p.address?.city ?? '',
        state: p.address?.state ?? '',
        pincode: p.address?.pincode ?? '',
        gstin: p.gstin ?? '',
        pan: p.pan ?? '',
        holder: p.bankRef?.holder ?? '',
        accountLast4: p.bankRef?.last4 ?? '',
        ifsc: p.bankRef?.ifsc ?? '',
        description: p.description ?? '',
        returnPolicy: p.returnPolicy ?? '',
      }));
    }
  }, [data]);

  if (loading) return <PageLoading />;
  const locked = ['under_review', 'approved'].includes(data?.profile?.status);
  const s = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function up(type: string, file?: File) {
    if (!file) return;
    const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
    setDocStates((prev) => ({
      ...prev,
      [type]: { status: 'uploading', progress: 10, fileName: file.name, previewUrl, file },
    }));
    try {
      const r = await uploadImage(file, 'kyc', (pct) => {
        setDocStates((prev) => ({
          ...prev,
          [type]: { ...prev[type], progress: pct },
        }));
      });
      setDocStates((prev) => ({
        ...prev,
        [type]: { ...prev[type], status: 'uploaded', progress: 100, publicId: r.publicId, error: undefined },
      }));
      toast('Document uploaded securely');
    } catch (e) {
      const msg = errMsg(e);
      setDocStates((prev) => ({
        ...prev,
        [type]: { ...prev[type], status: 'failed', progress: 0, error: msg },
      }));
      toast(msg, 'bad');
    }
  }

  function removeDoc(type: string) {
    setDocStates((prev) => {
      const copy = { ...prev };
      delete copy[type];
      return copy;
    });
  }

  const uploadedDocs = Object.entries(docStates)
    .filter(([, st]) => st.status === 'uploaded' && st.publicId)
    .map(([type, st]) => ({ type, publicId: st.publicId! }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);

    // Client-side format checks
    const panVal = f.pan.trim().toUpperCase();
    const ifscVal = f.ifsc.trim().toUpperCase();
    const gstVal = f.gstin.trim().toUpperCase();
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panVal)) {
      toast('Enter a valid 10-character PAN (e.g. ABCDE1234F)', 'bad');
      return;
    }
    if (gstVal && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstVal)) {
      toast('Enter a valid 15-character GSTIN', 'bad');
      return;
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscVal)) {
      toast('Enter a valid 11-character IFSC (e.g. SBIN0001234)', 'bad');
      return;
    }

    setBusy(true);
    try {
      await api('/seller/apply', {
        body: {
          shopName: f.shopName.trim(),
          legalName: f.legalName.trim(),
          contactEmail: f.contactEmail.trim(),
          contactPhone: f.contactPhone.trim(),
          address: { line1: f.line1.trim(), city: f.city.trim(), state: f.state.trim(), pincode: f.pincode.trim() },
          gstin: gstVal || '',
          pan: panVal,
          bank: { holder: f.holder.trim(), accountLast4: f.accountLast4.trim(), ifsc: ifscVal },
          kycDocs: uploadedDocs,
          description: f.description || undefined,
          returnPolicy: f.returnPolicy || undefined,
          shippingPolicy: f.shippingPolicy || undefined,
        },
      });
      toast('Application submitted');
      await reloadAuth();
    } catch (e) {
      setErr(e);
      toast(errMsg(e), 'bad');
    } finally {
      setBusy(false);
    }
  }

  const errFor = (k: string) => {
    if (k === 'line1') return fieldErr(err, 'address.line1') ?? fieldErr(err, 'line1');
    if (k === 'city') return fieldErr(err, 'address.city') ?? fieldErr(err, 'city');
    if (k === 'state') return fieldErr(err, 'address.state') ?? fieldErr(err, 'state');
    if (k === 'pincode') return fieldErr(err, 'address.pincode') ?? fieldErr(err, 'pincode');
    if (k === 'holder') return fieldErr(err, 'bank.holder') ?? fieldErr(err, 'holder');
    if (k === 'accountLast4') return fieldErr(err, 'bank.accountLast4') ?? fieldErr(err, 'accountLast4');
    if (k === 'ifsc') return fieldErr(err, 'bank.ifsc') ?? fieldErr(err, 'ifsc');
    return fieldErr(err, k);
  };

  const I = (k: string, label: string, extra: any = {}) => (
    <Field label={label} error={errFor(k)}>
      <input className="input min-w-0" value={f[k]} onChange={s(k)} disabled={locked} {...extra} />
    </Field>
  );

  return (
    <form onSubmit={submit} className="space-y-6 min-w-0">
      <h1 className="text-2xl sm:text-3xl md:text-4xl">Seller application</h1>
      {locked && (
        <Notice>
          Status: <strong>{seller?.status.replace('_', ' ')}</strong>. You can’t edit while it’s being reviewed.
        </Notice>
      )}
      {err ? <Notice tone="bad">{errMsg(err)}</Notice> : null}

      <section className="card grid gap-4 p-4 sm:p-5 sm:grid-cols-2 min-w-0">
        <h2 className="text-xl sm:col-span-2">Business details</h2>
        {I('shopName', 'Shop name')}
        {I('legalName', 'Legal business name')}
        {I('contactEmail', 'Contact email', { type: 'email' })}
        {I('contactPhone', 'Contact mobile', { inputMode: 'numeric', maxLength: 10 })}
        <div className="sm:col-span-2">{I('line1', 'Business address')}</div>
        {I('city', 'City')}
        {I('state', 'State')}
        {I('pincode', 'Pincode', { inputMode: 'numeric', maxLength: 6 })}
        {I('gstin', 'GSTIN (if applicable)', { placeholder: '22AAAAA0000A1Z5', maxLength: 15 })}
        {I('pan', 'PAN', { placeholder: 'ABCDE1234F', maxLength: 10 })}
      </section>

      <section className="card grid gap-4 p-4 sm:p-5 sm:grid-cols-3 min-w-0">
        <h2 className="text-xl sm:col-span-3">Bank details for payouts</h2>
        {I('holder', 'Account holder')}
        {I('accountLast4', 'Last 4 digits of account', { maxLength: 4, inputMode: 'numeric' })}
        {I('ifsc', 'IFSC', { placeholder: 'SBIN0001234', maxLength: 11 })}
        <p className="text-xs text-muted sm:col-span-3 break-words">
          We store only the last 4 digits. Full details are collected through our payment partner at payout setup.
        </p>
      </section>

      <section className="card space-y-3 p-4 sm:p-5 min-w-0">
        <h2 className="text-xl">Verification documents</h2>
        <Notice>
          These are used only to verify your business. They are stored privately and never shown to buyers or other sellers.
        </Notice>
        <div className="grid gap-3 sm:grid-cols-2">
          {DOCS.map(([t, l]) => {
            const st = docStates[t];
            return (
              <div key={t} className="rounded-xl border border-line p-3 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium truncate">{l}</p>
                  {st?.status === 'uploaded' && <span className="text-xs font-semibold text-ok shrink-0">✓ Uploaded</span>}
                  {st?.status === 'uploading' && <span className="text-xs font-semibold text-plum shrink-0">{st.progress}%</span>}
                  {st?.status === 'failed' && <span className="text-xs font-semibold text-bad shrink-0">Failed</span>}
                </div>
                {st?.status === 'uploading' && (
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ivory">
                    <div className="h-full bg-plum transition-all" style={{ width: `${st.progress}%` }} />
                  </div>
                )}
                {st?.fileName && (
                  <p className="mt-1 truncate text-xs text-muted">{st.fileName}</p>
                )}
                {st?.error && <p className="mt-1 text-xs text-bad break-words">{st.error}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    disabled={locked || st?.status === 'uploading'}
                    onChange={(e) => up(t, e.target.files?.[0])}
                    aria-label={`Upload ${l}`}
                    className="w-full text-xs file:mr-2 file:rounded-full file:border-0 file:bg-plum-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-plum"
                  />
                  {st?.status === 'failed' && st.file && (
                    <button type="button" onClick={() => up(t, st.file)} className="text-xs font-semibold text-plum underline">
                      Retry
                    </button>
                  )}
                  {(st?.status === 'uploaded' || st?.status === 'failed') && !locked && (
                    <button type="button" onClick={() => removeDoc(t)} className="text-xs text-muted underline">
                      Remove
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {fieldErr(err, 'kycDocs') && <p className="text-sm text-bad">Upload at least one document.</p>}
      </section>

      <section className="card grid gap-4 p-4 sm:p-5 min-w-0">
        <h2 className="text-xl">Shop policies (optional)</h2>
        <Field label="About your shop">
          <textarea className="input min-h-20" value={f.description} onChange={s('description')} disabled={locked} />
        </Field>
        <Field label="Return policy">
          <textarea className="input min-h-20" value={f.returnPolicy} onChange={s('returnPolicy')} disabled={locked} />
        </Field>
      </section>

      {!locked && (
        <>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 shrink-0 accent-[#BB1042]"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>I confirm the details are accurate and agree to Darpana reviewing my documents.</span>
          </label>
          <button className="btn-primary w-full sm:w-auto" disabled={busy || !consent}>
            {busy ? 'Submitting…' : 'Send details to admin'}
          </button>
        </>
      )}
    </form>
  );
}
