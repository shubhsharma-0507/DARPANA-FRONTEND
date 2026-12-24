'use client';
import { Bell, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ErrorBox, Notice, PageLoading, useToast } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { api, errMsg, money } from '@/lib/api';
import { useFetch } from '@/lib/hooks';

function AdminMfaSetup() {
  const { reload } = useAuth();
  const toast = useToast();
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  async function startSetup() {
    setBusy(true);
    try {
      const r = await api('/auth/mfa/setup', { method: 'POST', body: {} });
      setSecret(r.secret);
    } catch (e) {
      toast(errMsg(e), 'bad');
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (code.trim().length !== 6) {
      toast('Enter the 6-digit code from Google Authenticator', 'bad');
      return;
    }
    setBusy(true);
    try {
      await api('/auth/mfa/verify', { method: 'POST', body: { code: code.trim() } });
      toast('Two-step verification enabled!');
      await reload();
    } catch (e) {
      toast(errMsg(e), 'bad');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Notice tone="warn">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldCheck size={18} />
            <span>Two-step verification (2FA) is required for admin access</span>
          </div>
          {!secret && (
            <button type="button" onClick={startSetup} disabled={busy} className="btn-primary btn-sm">
              {busy ? 'Loading…' : 'Setup 2FA Now'}
            </button>
          )}
        </div>
        {secret && (
          <form onSubmit={verify} className="space-y-3 rounded-xl bg-white/80 p-3 text-ink border border-line">
            <p className="text-xs">
              1. Open <strong>Google Authenticator</strong> → <strong>+</strong> → <strong>Enter a setup key</strong>.<br />
              2. Paste this key: <code className="rounded bg-ivory px-2 py-0.5 font-mono font-bold select-all">{secret}</code>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                className="input !w-44 tnum"
                inputMode="numeric"
                maxLength={6}
                placeholder="6-digit code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <button type="submit" disabled={busy} className="btn-primary btn-sm">
                {busy ? 'Verifying…' : 'Verify & Enable'}
              </button>
            </div>
          </form>
        )}
      </div>
    </Notice>
  );
}

const Stat = ({ label, value, href, alert }: { label: string; value: React.ReactNode; href?: string; alert?: boolean }) => { const c = <div className={`card p-5 ${alert ? 'border-coral/50 bg-blush-soft' : ''}`}><p className="text-sm text-muted">{label}</p><p className="tnum mt-1 font-serif text-3xl text-plum">{value}</p></div>; return href ? <Link href={href}>{c}</Link> : c; };
export default function Overview() {
  const { me } = useAuth(); const { data, loading, error, reload } = useFetch<any>('/admin/dashboard'); const notes = useFetch<any>('/admin/notifications');
  if (loading) return <PageLoading />; if (error) return <ErrorBox message={error} onRetry={reload} />;
  return <div className="space-y-5"><h1 className="text-3xl md:text-4xl">Marketplace overview</h1>
    {!me?.mfaEnabled && <AdminMfaSetup />}
    {notes.data && notes.data.items.length > 0 && <section className="card p-5" aria-label="Notifications"><div className="mb-2 flex items-center justify-between"><h2 className="flex items-center gap-2 text-xl"><Bell size={20} aria-hidden />New requests {notes.data.unread > 0 && <span className="tnum rounded-full bg-coral px-2 py-0.5 text-xs text-white">{notes.data.unread} new</span>}</h2>{notes.data.unread > 0 && <button className="text-sm text-coral underline" onClick={async () => { await api('/admin/notifications/read', { body: {} }); notes.reload(); }}>Mark all read</button>}</div>
      <ul className="divide-y divide-line">{notes.data.items.slice(0, 6).map((n: any) => <li key={n._id} className="flex items-start justify-between gap-3 py-2 text-sm"><span><strong className={n.readAt ? 'font-medium' : 'font-semibold'}>{n.title}</strong><span className="block text-muted">{n.body}</span><span className="text-xs text-muted">{new Date(n.createdAt).toLocaleString('en-IN')}</span></span>{n.link && <Link href={n.link} className="btn-ghost btn-sm shrink-0">Open</Link>}</li>)}</ul></section>}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="GMV" value={money(data.gmv)} /><Stat label="Paid orders" value={data.paidOrders} href="/admin/orders" /><Stat label="Commission earned" value={money(data.commissionEarned)} /><Stat label="Payout liability" value={money(data.payoutLiability)} href="/admin/settlements" />
      <Stat label="Active buyers" value={data.activeBuyers} href="/admin/users" /><Stat label="Active sellers" value={data.activeSellers} href="/admin/sellers" /><Stat label="Seller requests pending" value={data.pendingSellers} href="/admin/sellers" alert={data.pendingSellers > 0} /><Stat label="Products awaiting review" value={data.pendingProducts + data.pendingListings} href="/admin/products" alert={data.pendingProducts > 0} />
      <Stat label="Open returns" value={data.openReturns} href="/admin/returns" alert={data.openReturns > 0} /><Stat label="Refunded orders" value={data.refunds} /><Stat label="Reported reviews" value={data.reportedReviews} href="/admin/reviews" alert={data.reportedReviews > 0} /></div></div>;
}
