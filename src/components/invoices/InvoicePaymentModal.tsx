import { useEffect, useState } from 'react';
import { X, Wallet, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLang } from '../../contexts/LangContext';
import { formatVND, formatDateVN } from '../../lib/format';
import { recordPayment, type Invoice, type PaymentMethod } from '../../lib/useInvoices';

interface Props {
  open: boolean;
  invoice: Invoice | null;
  onClose: () => void;
  onPaid?: () => void;
}

const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'CASH', label: 'Tiền mặt' },
  { value: 'BANK', label: 'Chuyển khoản' },
  { value: 'CARD', label: 'Thẻ' },
  { value: 'OTHER', label: 'Khác' },
];

export default function InvoicePaymentModal({ open, invoice, onClose, onPaid }: Props) {
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  const [amount, setAmount] = useState<string>('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (open && invoice) {
      const remaining = invoice.outstandingAmount ?? Math.max(0, (invoice.total ?? 0) - (invoice.paidAmount ?? 0));
      setAmount(String(remaining));
      setMethod('CASH');
      setPaymentDate(new Date().toISOString().slice(0, 10));
      setNote('');
      setError(null);
      setSuccess(false);
    }
  }, [open, invoice]);

  if (!open || !invoice) return null;

  const total = invoice.total ?? 0;
  const paid = invoice.paidAmount ?? 0;
  const remaining = invoice.outstandingAmount ?? Math.max(0, total - paid);
  const numAmount = Number(amount) || 0;
  const exceeds = numAmount > remaining;

  const submit = async () => {
    setError(null);
    if (!currentOrgId) { setError('Thiếu organization'); return; }
    if (numAmount <= 0) { setError(t('payment.errorAmount')); return; }
    if (numAmount > remaining) { setError(t('payment.errorExceeds')); return; }

    setBusy(true);
    try {
      await recordPayment({
        orgId: currentOrgId,
        userId: user?.uid ?? '',
        invoiceId: invoice.id,
        amount: numAmount,
        paymentMethod: method,
        note: note || undefined,
        paymentDate,
      });
      setSuccess(true);
      setTimeout(() => {
        onPaid?.();
        onClose();
      }, 800);
    } catch (e: any) {
      setError(e?.message || t('payment.errorGeneric'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card border border-border rounded-lg shadow-xl w-full max-w-lg">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h3 className="text-lg font-semibold inline-flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" /> {t('payment.title')}
          </h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-muted" disabled={busy}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Invoice summary */}
          <div className="bg-muted/50 rounded-md p-3 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('payment.invoiceNumber')}</span>
              <span className="font-medium">{invoice.invoiceNumber} <span className="text-xs text-muted-foreground">#{invoice.id.slice(-8).toUpperCase()}</span></span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('payment.partner')}</span>
              <span className="font-medium">{invoice.partnerName} ({invoice.partnerCode})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('payment.invoiceDate')}</span>
              <span>{formatDateVN(invoice.date)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-1 mt-1">
              <span className="text-muted-foreground">{t('payment.total')}</span>
              <span className="font-bold tabular">{formatVND(total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('payment.paid')}</span>
              <span className="tabular text-success">{formatVND(paid)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('payment.remaining')}</span>
              <span className="font-bold tabular text-warning">{formatVND(remaining)}</span>
            </div>
          </div>

          {remaining <= 0 ? (
            <div className="bg-success/10 text-success border border-success/30 rounded-md p-3 text-sm inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" /> {t('payment.alreadyPaid')}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-foreground/80 mb-1 block">{t('payment.amount')}</label>
                  <input
                    type="number"
                    min={0}
                    max={remaining}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className={`w-full h-10 px-3 rounded-md border ${exceeds ? 'border-destructive' : 'border-input'} bg-background text-sm`}
                    disabled={busy}
                  />
                  <p className="text-[10px] text-muted-foreground mt-1">{formatVND(numAmount)}</p>
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground/80 mb-1 block">{t('payment.method')}</label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                    disabled={busy}
                  >
                    {METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground/80 mb-1 block">{t('payment.date')}</label>
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                    disabled={busy}
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setAmount(String(remaining))}
                    className="h-10 w-full px-3 rounded-md border border-input bg-background text-sm hover:bg-muted"
                    disabled={busy}
                  >
                    {t('payment.payFull')}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-foreground/80 mb-1 block">{t('payment.note')}</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t('payment.notePlaceholder')}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                  disabled={busy}
                />
              </div>

              {error && (
                <div className="bg-destructive/10 text-destructive border border-destructive/30 rounded-md p-3 text-sm inline-flex items-center gap-2 w-full">
                  <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
                </div>
              )}
              {success && (
                <div className="bg-success/10 text-success border border-success/30 rounded-md p-3 text-sm inline-flex items-center gap-2 w-full">
                  <CheckCircle2 className="h-4 w-4" /> {t('payment.successMsg')}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 p-4 border-t border-border">
          <button
            onClick={onClose}
            disabled={busy}
            className="h-10 px-4 rounded-md border border-input bg-background text-sm hover:bg-muted disabled:opacity-50"
          >
            {t('common.cancel')}
          </button>
          {remaining > 0 && (
            <button
              onClick={submit}
              disabled={busy || numAmount <= 0 || exceeds || success}
              className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium inline-flex items-center gap-2 disabled:opacity-50"
            >
              {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> {t('payment.saving')}</> : <><Wallet className="h-4 w-4" /> {t('payment.confirmPay')}</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
