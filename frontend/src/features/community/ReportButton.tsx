import { useState } from 'react';
import { Flag } from 'lucide-react';
import { API_BASE } from '../application/api';

export function ReportButton({ token, targetType, targetId }: { token: string; targetType: string; targetId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    if (!reason.trim()) return;
    setReportBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ targetType, targetId, reason: reason.trim() }),
      });
      if (res.ok || res.status === 409) {
        setDone(true);
        setOpen(false);
      }
    } finally {
      setReportBusy(false);
    }
  }

  if (done) return <span style={{ fontSize: '0.75rem', opacity: 0.5 }}>Reported</span>;

  return (
    <span style={{ display: 'inline-block' }}>
      <button
        type="button"
        className="iconButton"
        onClick={() => setOpen((v) => !v)}
        aria-label="Report"
        style={{ opacity: 0.4, padding: 2 }}
        title="Report this content"
      >
        <Flag size={13} />
      </button>
      {open && (
        <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
          <label className="field">
            <span>Reason for report</span>
            <textarea
              rows={2}
              placeholder="Spam, harassment, off-topic…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={reportBusy}
            />
          </label>
          <div className="buttonRow">
            <button type="button" onClick={() => void submit()} disabled={reportBusy || !reason.trim()}>
              <Flag size={13} />
              {reportBusy ? 'Submitting…' : 'Submit report'}
            </button>
            <button type="button" className="secondaryButton" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      )}
    </span>
  );
}
