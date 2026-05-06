import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { Camera, Check, X, AlertTriangle, ScanLine, Keyboard } from 'lucide-react';
import { formatNumberVN } from '../lib/format';
import { writeAuditLog } from '../lib/auditLog';

interface Scan { code: string; ts: number; ok: boolean }

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

export default function KiemKe() {
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [scans, setScans] = useState<Scan[]>([]);
  const [manual, setManual] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [permError, setPermError] = useState<string | null>(null);
  const [target, setTarget] = useState(50);
  const [zone, setZone] = useState('A1');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraReady(true);
      } catch (e: any) {
        setPermError(e?.message ?? 'Không truy cập được camera. Hãy cấp quyền trong trình duyệt.');
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const beep = (ok: boolean) => {
    try {
      const WebAudioContext = window.AudioContext || window.webkitAudioContext;
      const ctx = new WebAudioContext();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.frequency.value = ok ? 880 : 220;
      g.gain.value = 0.05;
      o.start();
      setTimeout(() => { o.stop(); ctx.close(); }, ok ? 120 : 220);
    } catch {}
    if (!ok && navigator.vibrate) navigator.vibrate([120, 60, 120]);
    else if (ok && navigator.vibrate) navigator.vibrate(30);
  };

  const submitScan = (code: string) => {
    if (!code) return;
    const ok = !!code.trim();
    setScans((arr) => [{ code: code.trim(), ts: Date.now(), ok }, ...arr]);
    beep(ok);
    setManual('');
  };

  const onManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitScan(manual);
  };

  const finish = async () => {
    if (!currentOrgId) return;
    try {
      // Compute MATCH / OVER / SHORT result against target
      const counted = scans.length;
      const result = counted === target ? 'MATCH' : counted > target ? 'OVER' : 'SHORT';
      const variance = counted - target;
      const staffName = user?.displayName ?? user?.email ?? '';

      const ref = await addDoc(collection(db, 'organizations', currentOrgId, 'stocktakes'), {
        orgId: currentOrgId,
        zone,
        target,
        counted,
        variance,
        result,
        scans,
        createdBy: user?.uid,
        createdByName: staffName,
        countedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });
      writeAuditLog(currentOrgId, user!.uid, {
        action: 'FINISH_STOCKTAKE',
        detail: `Hoàn tất kiểm kê zone ${zone} — ${counted}/${target} (${result}, lệch ${variance >= 0 ? '+' : ''}${variance}), nhân viên: ${staffName}`,
        collectionName: 'stocktakes',
        docId: ref.id,
        meta: { zone, target, counted, variance, result, staff: staffName, okCount: scans.filter((s) => s.ok).length },
      });
      alert(`✅ Đã lưu kiểm kê — Kết quả: ${result === 'MATCH' ? 'KHỚP' : result === 'OVER' ? `THỪA (+${variance})` : `THIẾU (${variance})`}`);
      setScans([]);
    } catch (e) {
      console.error(e);
      alert('Lưu phiên kiểm kê thất bại.');
    }
  };

  return (
    <div className="fixed inset-0 lg:relative lg:min-h-screen lg:p-0 bg-black text-white flex flex-col">
      {/* Camera 70% màn hình */}
      <div className="relative flex-1 bg-black overflow-hidden">
        <video ref={videoRef} playsInline muted className="absolute inset-0 w-full h-full object-cover" />
        {/* Counter lớn ở trên */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
          <div className="bg-black/60 backdrop-blur rounded-lg px-3 py-2">
            <div className="text-[10px] text-white/70 uppercase">{t('stocktake.zone')}</div>
            <select value={zone} onChange={(e) => setZone(e.target.value)} className="bg-transparent text-white font-bold text-base outline-none">
              {['A1', 'A2', 'B1', 'B2', 'C1'].map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
          </div>
          <div className="bg-black/60 backdrop-blur rounded-lg px-3 py-2 text-right">
            <div className="text-[10px] text-white/70 uppercase">{t('stocktake.scanned')}</div>
            <div className="font-extrabold tabular text-2xl">
              {formatNumberVN(scans.length)}<span className="text-white/50 text-sm font-medium"> / {formatNumberVN(target)}</span>
            </div>
            {scans.length > 0 && (
              <div className={`text-[10px] font-bold mt-0.5 ${
                scans.length === target ? 'text-success' :
                scans.length > target ? 'text-warning' :
                'text-danger'
              }`}>
                {scans.length === target ? '✓ MATCH' :
                 scans.length > target ? `+${scans.length - target} OVER` :
                 `${scans.length - target} SHORT`}
              </div>
            )}
          </div>
        </div>

        {/* Overlay hướng dẫn */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="border-2 border-white/80 rounded-2xl w-64 h-40 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
            <div className="absolute -top-6 left-0 right-0 text-center text-xs text-white/80 flex items-center justify-center gap-1">
              <ScanLine className="h-3.5 w-3.5" /> {t('stocktake.qrPrompt')}
            </div>
          </div>
        </div>

        {permError && (
          <div className="absolute inset-x-4 top-20 bg-danger/90 text-white rounded-md px-3 py-2 text-sm flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 mt-0.5" /> {permError}
          </div>
        )}
        {!cameraReady && !permError && (
          <div className="absolute inset-x-4 top-20 bg-black/70 text-white rounded-md px-3 py-2 text-sm flex items-center gap-2">
            <Camera className="h-4 w-4" /> {t('stocktake.cameraInit')}
          </div>
        )}

        {/* Last scan badge */}
        {scans[0] && (
          <div className="absolute bottom-4 left-4 right-4 flex items-center justify-center">
            <div className={`px-4 py-2 rounded-full text-sm font-semibold ${scans[0].ok ? 'bg-success text-white' : 'bg-danger text-white'}`}>
              {scans[0].ok ? '✅' : '❌'} <span className="mono">{scans[0].code}</span>
            </div>
          </div>
        )}
      </div>

      {/* Action area dưới (sticky) */}
      <div className="bg-card text-foreground border-t border-border p-3 space-y-3">
        <form onSubmit={onManualSubmit} className="flex gap-2">
          <Keyboard className="h-5 w-5 text-muted-foreground self-center" />
          <input
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder={t('stocktake.manual')}
            className="flex-1 h-12 px-3 rounded-md border border-input bg-background text-base focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none btn-touch"
          />
          <button type="submit" className="h-12 px-4 rounded-md bg-primary text-primary-foreground text-sm font-semibold btn-touch">
            {t('stocktake.confirm')}
          </button>
        </form>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => submitScan('SKIP')} className="h-12 rounded-md border border-input bg-card text-sm font-medium inline-flex items-center justify-center gap-2 btn-touch">
            <X className="h-4 w-4" /> {t('stocktake.skip')}
          </button>
          <button onClick={finish} className="h-12 rounded-md bg-success text-white text-sm font-semibold inline-flex items-center justify-center gap-2 btn-touch">
            <Check className="h-4 w-4" /> {t('stocktake.finish')}
          </button>
        </div>
        <div className="text-[11px] text-muted-foreground text-center">{t('stocktake.target')} <input type="number" value={target} onChange={(e) => setTarget(Number(e.target.value))} className="w-16 mx-1 h-7 px-1 rounded border border-input bg-background tabular text-center" /> {t('stocktake.receipts')}</div>
      </div>
    </div>
  );
}
