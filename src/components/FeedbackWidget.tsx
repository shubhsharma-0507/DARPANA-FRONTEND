'use client';
import { useState } from 'react';
import { MessageSquarePlus, X } from 'lucide-react';
import { api, errMsg } from '@/lib/api';
import { useToast } from '@/components/ui';

export function FeedbackWidget() {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setBusy(true);
    try {
      await api('/feedback', {
        body: {
          rating,
          message: message.trim(),
          page: typeof window !== 'undefined' ? window.location.pathname : '/',
        },
      });
      toast('Thank you for your feedback!');
      setMessage('');
      setOpen(false);
    } catch (err) {
      toast(errMsg(err), 'bad');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Send feedback"
          className="flex items-center gap-2 rounded-full bg-[#5C0F2E] px-4 py-2.5 text-xs font-semibold text-white shadow-luxury hover:bg-[#4A081E] transition"
        >
          <MessageSquarePlus className="h-4 w-4" />
          <span className="hidden sm:inline">Feedback</span>
        </button>
      ) : (
        <form onSubmit={submit} className="card w-80 max-w-[calc(100vw-2rem)] p-4 space-y-3 bg-white">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#3A0A1F]">Share your feedback</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close feedback" className="p-1 text-muted hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                className={`h-8 w-8 rounded-full text-xs font-semibold border ${
                  rating >= n ? 'bg-[#5C0F2E] text-white border-[#5C0F2E]' : 'border-line text-muted'
                }`}
              >
                {n}★
              </button>
            ))}
          </div>
          <textarea
            className="input min-h-20 text-sm"
            placeholder="Tell us what you love or what we can improve…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={500}
            required
          />
          <button type="submit" disabled={busy} className="btn-primary btn-sm w-full">
            {busy ? 'Sending…' : 'Submit feedback'}
          </button>
        </form>
      )}
    </div>
  );
}
