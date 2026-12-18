'use client';
import { useState } from 'react';
import { Badge, Empty, ErrorBox, Modal, Notice, PageLoading, StatusBadge, useToast } from '@/components/ui';
import { api, errMsg } from '@/lib/api';
import { useFetch } from '@/lib/hooks';

export default function Sellers() {
  const [status, setStatus] = useState('submitted');
  const { data, loading, error, reload } = useFetch<any>('/admin/sellers', { status });
  const toast = useToast();
  const [s, setS] = useState<any>(null);
  const [comment, setComment] = useState('');
  const [pct, setPct] = useState('');
  const [docUrl, setDocUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function decide(decision: string) {
    if (pct !== '' && (Number(pct) < 0 || Number(pct) > 100 || Number.isNaN(Number(pct)))) {
      toast('Commission override must be between 0 and 100%', 'bad');
      return;
    }
    setBusy(true);
    try {
      await api(`/admin/sellers/${s._id}/decision`, {
        body: {
          decision,
          comment: comment || undefined,
          commissionOverridePercent: pct === '' ? undefined : Number(pct),
        },
      });
      toast('Decision saved');
      setS(null);
      setComment('');
      setDocUrl(null);
      reload();
    } catch (e) {
      toast(errMsg(e), 'bad');
    } finally {
      setBusy(false);
    }
  }

  async function viewDoc(sellerId: string, publicId: string) {
    try {
      const r = await api(`/admin/sellers/${sellerId}/kyc-doc?publicId=${encodeURIComponent(publicId)}`);
      setDocUrl(r.url);
    } catch (e) {
      toast(errMsg(e), 'bad');
    }
  }

  return (
    <div className="space-y-4 min-w-0">
      <h1 className="text-2xl sm:text-3xl md:text-4xl">Sellers & KYC</h1>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {['submitted', 'under_review', 'approved', 'rejected', 'suspended', 'draft'].map((x) => (
          <button
            key={x}
            onClick={() => setStatus(x)}
            aria-pressed={status === x}
            className={`min-h-[40px] shrink-0 rounded-full border px-4 text-sm capitalize ${
              status === x ? 'border-plum bg-plum text-white' : 'border-line bg-white'
            }`}
          >
            {x.replace('_', ' ')}
          </button>
        ))}
      </div>

      {loading ? (
        <PageLoading />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !data.items.length ? (
        <Empty title={`No ${status.replace('_', ' ')} sellers`} />
      ) : (
        <div className="space-y-3">
          {data.items.map((x: any) => (
            <div key={x._id} className="card flex flex-wrap items-center justify-between gap-3 p-4 min-w-0">
              <div className="min-w-0">
                <p className="font-medium truncate">{x.shopName}</p>
                <p className="text-sm text-muted truncate">
                  {x.legalName || 'No legal name'} · {x.userId?.email}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {x.kycComplete ? <Badge tone="ok">KYC complete</Badge> : <Badge tone="warn">KYC incomplete</Badge>}
                <StatusBadge s={x.status} />
                <button
                  className="btn-plum btn-sm"
                  onClick={() => {
                    setS(x);
                    setPct(x.commissionOverridePercent ?? '');
                    setDocUrl(null);
                  }}
                >
                  Review
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!s} onClose={() => { setS(null); setDocUrl(null); }} title={s?.shopName ?? ''}>
        {s && (
          <div className="space-y-3 text-sm">
            {!s.kycComplete && (
              <Notice tone="warn">
                <p className="font-semibold">Cannot approve yet — missing KYC items:</p>
                <ul className="mt-1 list-disc pl-4 text-xs">
                  {(s.missingFields?.length ? s.missingFields : ['Complete KYC details']).map((m: string) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </Notice>
            )}
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 break-words">
              <dt className="text-muted">Legal name</dt>
              <dd>{s.legalName || '—'}</dd>
              <dt className="text-muted">Contact</dt>
              <dd>{[s.contactEmail, s.contactPhone].filter(Boolean).join(' · ') || '—'}</dd>
              <dt className="text-muted">Address</dt>
              <dd>{[s.address?.line1, s.address?.city, s.address?.state, s.address?.pincode].filter(Boolean).join(', ') || '—'}</dd>
              <dt className="text-muted">GSTIN</dt>
              <dd>{s.gstin || '—'}</dd>
              <dt className="text-muted">PAN</dt>
              <dd>{s.pan || '—'}</dd>
              <dt className="text-muted">Bank</dt>
              <dd>{s.bankRef?.last4 ? `${s.bankRef.holder} ••${s.bankRef.last4} ${s.bankRef.ifsc}` : '—'}</dd>
              <dt className="text-muted">KYC documents</dt>
              <dd className="space-y-1">
                {s.kycDocs?.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {s.kycDocs.map((d: any, i: number) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => viewDoc(s._id, d.publicId)}
                        className="rounded-full border border-plum/30 bg-plum-soft px-2.5 py-0.5 text-xs font-medium text-plum hover:bg-plum hover:text-white"
                      >
                        View {d.type}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span>none</span>
                )}
              </dd>
            </dl>

            {docUrl && (
              <div className="rounded-xl border border-line bg-ivory p-2">
                <div className="mb-1 flex items-center justify-between text-xs text-muted">
                  <span>Document preview (signed)</span>
                  <button type="button" onClick={() => setDocUrl(null)} className="underline">Close</button>
                </div>
                <img src={docUrl} alt="KYC document" className="max-h-64 w-full rounded-lg object-contain bg-white" />
              </div>
            )}

            <div>
              <label className="label">Commission override % (0–100, optional)</label>
              <input className="input tnum" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} />
            </div>
            <div>
              <label className="label">Note to seller (required to reject/suspend)</label>
              <textarea className="input min-h-20" value={comment} onChange={(e) => setComment(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary btn-sm" disabled={busy || !s.kycComplete} onClick={() => decide('approved')}>
                {busy ? 'Saving…' : 'Approve'}
              </button>
              <button className="btn-ghost btn-sm" disabled={busy} onClick={() => decide('under_review')}>
                Mark under review
              </button>
              <button className="btn-ghost btn-sm" disabled={busy} onClick={() => decide('rejected')}>
                Reject
              </button>
              <button className="btn-ghost btn-sm text-bad" disabled={busy} onClick={() => decide('suspended')}>
                Suspend
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
