import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addDoc, collection, serverTimestamp, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useLang } from '../../contexts/LangContext';
import { UserRole, canManageTransfers, mapFirebaseError } from '../../lib/permissions';
import { Camera, Check, X, AlertTriangle, ScanLine, Keyboard, Warehouse, Package, ArrowRight } from 'lucide-react';
import { formatNumberVN } from '../../lib/format';
import { writeAuditLog } from '../../lib/auditLog';
import { useWarehouses } from '../../lib/useWarehouses';

interface Scan { 
  code: string; 
  ts: number; 
  ok: boolean;
  expectedQty?: number;
  actualQty?: number;
  variance?: number;
}

interface StocktakeItem {
  sku: string;
  name: string;
  expectedQty: number;
  actualQty: number;
  variance: number;
  zone?: string;
  lot?: string;
  expiry?: string;
}

interface StocktakeWizardProps {
  userRole: UserRole | null;
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

const steps = ['Chọn kho', 'Kiểm kê', 'Chênh lệch'] as const;

export default function StocktakeWizard({ userRole }: StocktakeWizardProps) {
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  const warehouses = useWarehouses(currentOrgId);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  const [currentStep, setCurrentStep] = useState<0 | 1 | 2>(0);
  const [selectedWarehouse, setSelectedWarehouse] = useState('');
  const [selectedZone, setSelectedZone] = useState('A1');
  const [scans, setScans] = useState<Scan[]>([]);
  const [manual, setManual] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [permError, setPermError] = useState<string | null>(null);
  const [targetCount, setTargetCount] = useState(0);
  const [stocktakeItems, setStocktakeItems] = useState<StocktakeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  // Initialize expected items from inventory
  const loadExpectedItems = async () => {
    if (!currentOrgId || !selectedWarehouse) return;
    
    setLoading(true);
    try {
      const inventoryQuery = query(
        collection(db, 'organizations', currentOrgId, 'inventory'),
        where('warehouse', '==', selectedWarehouse)
      );
      const inventorySnap = await getDocs(inventoryQuery);
      
      const items: StocktakeItem[] = inventorySnap.docs.map(doc => {
        const data = doc.data();
        return {
          sku: data.sku || '',
          name: data.name || '',
          expectedQty: data.qty || 0,
          actualQty: 0,
          variance: 0,
          zone: data.zone || 'A1',
          lot: data.lot,
          expiry: data.expiry
        };
      }).filter(item => item.sku);
      
      setStocktakeItems(items);
      setTargetCount(items.length);
    } catch (error) {
      console.error('Load inventory error:', error);
      alert(mapFirebaseError(error as any));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentStep === 1 && selectedWarehouse) {
      loadExpectedItems();
    }
  }, [currentStep, selectedWarehouse, currentOrgId]);

  useEffect(() => {
    if (currentStep !== 1) return;
    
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
  }, [currentStep]);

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
    
    // Find item in expected items
    const itemIndex = stocktakeItems.findIndex(item => 
      item.sku === code.trim() || 
      item.lot === code.trim()
    );
    
    if (itemIndex >= 0) {
      // Update actual quantity
      const updatedItems = [...stocktakeItems];
      updatedItems[itemIndex].actualQty += 1;
      updatedItems[itemIndex].variance = updatedItems[itemIndex].actualQty - updatedItems[itemIndex].expectedQty;
      setStocktakeItems(updatedItems);
      
      setScans(prev => [{ code: code.trim(), ts: Date.now(), ok: true }, ...prev]);
      beep(true);
    } else {
      setScans(prev => [{ code: code.trim(), ts: Date.now(), ok: false }, ...prev]);
      beep(false);
    }
    
    setManual('');
  };

  const onManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitScan(manual);
  };

  const calculateResults = () => {
    const totalExpected = stocktakeItems.reduce((sum, item) => sum + item.expectedQty, 0);
    const totalActual = stocktakeItems.reduce((sum, item) => sum + item.actualQty, 0);
    const totalVariance = totalActual - totalExpected;
    
    const matchedItems = stocktakeItems.filter(item => item.variance === 0);
    const overItems = stocktakeItems.filter(item => item.variance > 0);
    const shortItems = stocktakeItems.filter(item => item.variance < 0);
    
    return {
      totalExpected,
      totalActual,
      totalVariance,
      matchedItems,
      overItems,
      shortItems,
      result: totalVariance === 0 ? 'MATCH' : totalVariance > 0 ? 'OVER' : 'SHORT'
    };
  };

  const finishStocktake = async () => {
    if (!currentOrgId || !canManageTransfers(userRole)) return;
    
    setLoading(true);
    try {
      const results = calculateResults();
      const staffName = user?.displayName ?? user?.email ?? '';

      const ref = await addDoc(collection(db, 'organizations', currentOrgId, 'stocktakes'), {
        orgId: currentOrgId,
        warehouse: selectedWarehouse,
        zone: selectedZone,
        target: targetCount,
        counted: stocktakeItems.filter(item => item.actualQty > 0).length,
        variance: results.totalVariance,
        result: results.result,
        items: stocktakeItems,
        scans,
        createdBy: user?.uid,
        createdByName: staffName,
        countedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });

      writeAuditLog(currentOrgId, user!.uid, {
        action: 'FINISH_STOCKTAKE',
        detail: `Hoàn tất kiểm kê kho ${selectedWarehouse} zone ${selectedZone} — ${results.totalActual}/${results.totalExpected} (${results.result}, lệch ${results.totalVariance >= 0 ? '+' : ''}${results.totalVariance}), nhân viên: ${staffName}`,
        collectionName: 'stocktakes',
        docId: ref.id,
        meta: { warehouse: selectedWarehouse, zone: selectedZone, target: targetCount, counted: results.totalActual, variance: results.totalVariance, result: results.result, staff: staffName },
      });

      setSavedId(ref.id);
    } catch (error) {
      console.error(error);
      alert(mapFirebaseError(error as any));
    } finally {
      setLoading(false);
    }
  };

  const results = calculateResults();

  if (savedId) {
    return (
      <div className="page-container max-w-3xl mx-auto space-y-4">
        <div className="bg-success/10 border border-success/30 text-success rounded-lg p-4 flex items-center gap-3">
          <Check className="h-5 w-5" /> Đã hoàn tất kiểm kê #{savedId.slice(-8).toUpperCase()}
        </div>
        <div className="bg-card border border-border rounded-lg p-5 space-y-4">
          <h2 className="font-semibold">Kết quả kiểm kê</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div className="bg-muted/30 rounded-lg p-3">
              <div className="text-2xl font-bold text-primary">{formatNumberVN(results.totalExpected)}</div>
              <div className="text-xs text-muted-foreground">Dự kiến</div>
            </div>
            <div className="bg-muted/30 rounded-lg p-3">
              <div className="text-2xl font-bold text-success">{formatNumberVN(results.totalActual)}</div>
              <div className="text-xs text-muted-foreground">Thực tế</div>
            </div>
            <div className="bg-muted/30 rounded-lg p-3">
              <div className={`text-2xl font-bold ${results.totalVariance >= 0 ? 'text-warning' : 'text-danger'}`}>
                {results.totalVariance >= 0 ? '+' : ''}{formatNumberVN(results.totalVariance)}
              </div>
              <div className="text-xs text-muted-foreground">Chênh lệch</div>
            </div>
            <div className="bg-muted/30 rounded-lg p-3">
              <div className={`text-lg font-bold ${results.result === 'MATCH' ? 'text-success' : results.result === 'OVER' ? 'text-warning' : 'text-danger'}`}>
                {results.result === 'MATCH' ? 'KHỚP' : results.result === 'OVER' ? 'THỪA' : 'THIẾU'}
              </div>
              <div className="text-xs text-muted-foreground">Kết quả</div>
            </div>
          </div>
          <div className="flex justify-center">
            <button 
              onClick={() => {
                setSavedId(null);
                setCurrentStep(0);
                setSelectedWarehouse('');
                setSelectedZone('A1');
                setScans([]);
                setStocktakeItems([]);
              }}
              className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium"
            >
              Tạo phiên kiểm kê mới
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container max-w-5xl mx-auto space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Kiểm kê kho</h1>
        <p className="text-sm text-muted-foreground">3 steps: chọn kho → kiểm kê → chênh lệch</p>
      </header>

      <ol className="flex items-center gap-2 text-sm">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className={`h-7 w-7 rounded-full inline-flex items-center justify-center text-xs font-semibold ${i <= currentStep ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{i + 1}</span>
            <span className={i <= currentStep ? 'font-medium text-foreground' : 'text-muted-foreground'}>{s}</span>
            {i < steps.length - 1 && <span className="w-6 h-px bg-border mx-1" />}
          </li>
        ))}
      </ol>

      {/* Step 1: Choose Warehouse */}
      {currentStep === 0 && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-4">
          <h2 className="font-semibold flex items-center gap-2">
            <Warehouse className="h-5 w-5" /> Chọn kho kiểm kê
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">Kho <span className="text-danger">*</span></span>
              {warehouses.length > 0 ? (
                <select 
                  value={selectedWarehouse} 
                  onChange={(e) => setSelectedWarehouse(e.target.value)} 
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                >
                  <option value="">— Chọn kho —</option>
                  {warehouses.filter((w) => w.active).map((w) => (
                    <option key={w.id} value={w.code}>{w.name} ({w.code})</option>
                  ))}
                </select>
              ) : (
                <input 
                  value={selectedWarehouse} 
                  onChange={(e) => setSelectedWarehouse(e.target.value)} 
                  placeholder="Nhập tên kho" 
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                />
              )}
            </label>
            
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">Khu vực</span>
              <select 
                value={selectedZone} 
                onChange={(e) => setSelectedZone(e.target.value)} 
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                {['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'D1', 'D2'].map((z) => (
                  <option key={z} value={z}>{z}</option>
                ))}
              </select>
            </label>
          </div>
          
          <div className="flex justify-end">
            <button 
              disabled={!selectedWarehouse || !canManageTransfers(userRole)}
              onClick={() => setCurrentStep(1)}
              className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50 inline-flex items-center gap-2"
            >
              Tiếp tục <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Scan Items */}
      {currentStep === 1 && (
        <div className="space-y-4">
          {/* Progress Summary */}
          <div className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div>
                  <div className="text-xs text-muted-foreground">Kho/Khu vực</div>
                  <div className="font-semibold">{selectedWarehouse} - {selectedZone}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Tiến độ</div>
                  <div className="font-semibold">{stocktakeItems.filter(item => item.actualQty > 0).length} / {targetCount} SKU</div>
                </div>
              </div>
              <button 
                onClick={() => setCurrentStep(2)}
                className="h-9 px-3 rounded-md border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-sm font-medium"
              >
                Xem chênh lệch
              </button>
            </div>
          </div>

          {/* Camera View */}
          <div className="bg-black rounded-lg overflow-hidden" style={{ height: '400px' }}>
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            
            {/* Overlay */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="border-2 border-white/80 rounded-2xl w-64 h-40 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
                <div className="absolute -top-6 left-0 right-0 text-center text-xs text-white/80 flex items-center justify-center gap-1">
                  <ScanLine className="h-3.5 w-3.5" /> Đưa mã QR/Barcode vào khung
                </div>
              </div>
            </div>

            {permError && (
              <div className="absolute inset-x-4 top-8 bg-danger/90 text-white rounded-md px-3 py-2 text-sm flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 mt-0.5" /> {permError}
              </div>
            )}
            
            {!cameraReady && !permError && (
              <div className="absolute inset-x-4 top-8 bg-black/70 text-white rounded-md px-3 py-2 text-sm flex items-center gap-2">
                <Camera className="h-4 w-4" /> Đang khởi tạo camera…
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

          {/* Manual Input */}
          <div className="bg-card border border-border rounded-lg p-4">
            <form onSubmit={onManualSubmit} className="flex gap-2">
              <Keyboard className="h-5 w-5 text-muted-foreground self-center" />
              <input
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                placeholder="Nhập thủ công SKU hoặc lot..."
                className="flex-1 h-12 px-3 rounded-md border border-input bg-background text-base focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
              />
              <button type="submit" className="h-12 px-4 rounded-md bg-primary text-primary-foreground text-sm font-semibold">
                Xác nhận
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Step 3: Variance Report */}
      {currentStep === 2 && (
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-lg p-5">
            <h2 className="font-semibold mb-4">Báo cáo chênh lệch</h2>
            
            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-muted/30 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-primary">{formatNumberVN(results.totalExpected)}</div>
                <div className="text-xs text-muted-foreground">Tổng dự kiến</div>
              </div>
              <div className="bg-muted/30 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-success">{formatNumberVN(results.totalActual)}</div>
                <div className="text-xs text-muted-foreground">Tổng thực tế</div>
              </div>
              <div className="bg-muted/30 rounded-lg p-3 text-center">
                <div className={`text-2xl font-bold ${results.totalVariance >= 0 ? 'text-warning' : 'text-danger'}`}>
                  {results.totalVariance >= 0 ? '+' : ''}{formatNumberVN(results.totalVariance)}
                </div>
                <div className="text-xs text-muted-foreground">Tổng chênh lệch</div>
              </div>
              <div className="bg-muted/30 rounded-lg p-3 text-center">
                <div className={`text-lg font-bold ${results.result === 'MATCH' ? 'text-success' : results.result === 'OVER' ? 'text-warning' : 'text-danger'}`}>
                  {results.result === 'MATCH' ? 'KHỚP' : results.result === 'OVER' ? 'THỪA' : 'THIẾU'}
                </div>
                <div className="text-xs text-muted-foreground">Kết quả</div>
              </div>
            </div>

            {/* Detailed Items */}
            <div className="space-y-4">
              {results.shortItems.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-danger mb-2">Thiếu ({results.shortItems.length} SKU)</h3>
                  <div className="max-h-40 overflow-y-auto">
                    {results.shortItems.map((item, i) => (
                      <div key={i} className="flex justify-between items-center py-1 text-sm border-b border-border/50">
                        <div>
                          <span className="font-medium">{item.sku}</span>
                          <span className="text-muted-foreground ml-2">{item.name}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-danger">{item.actualQty}</span>
                          <span className="text-muted-foreground"> / {item.expectedQty}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {results.overItems.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-warning mb-2">Thừa ({results.overItems.length} SKU)</h3>
                  <div className="max-h-40 overflow-y-auto">
                    {results.overItems.map((item, i) => (
                      <div key={i} className="flex justify-between items-center py-1 text-sm border-b border-border/50">
                        <div>
                          <span className="font-medium">{item.sku}</span>
                          <span className="text-muted-foreground ml-2">{item.name}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-warning">{item.actualQty}</span>
                          <span className="text-muted-foreground"> / {item.expectedQty}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {results.matchedItems.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-success mb-2">Khớp ({results.matchedItems.length} SKU)</h3>
                  <div className="max-h-40 overflow-y-auto">
                    {results.matchedItems.slice(0, 10).map((item, i) => (
                      <div key={i} className="flex justify-between items-center py-1 text-sm border-b border-border/50">
                        <div>
                          <span className="font-medium">{item.sku}</span>
                          <span className="text-muted-foreground ml-2">{item.name}</span>
                        </div>
                        <div className="text-right text-success">
                          {item.actualQty} / {item.expectedQty}
                        </div>
                      </div>
                    ))}
                    {results.matchedItems.length > 10 && (
                      <div className="text-xs text-muted-foreground text-center py-2">
                        ... và {results.matchedItems.length - 10} SKU khác
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-between pt-4 border-t border-border">
              <button 
                onClick={() => setCurrentStep(1)}
                className="h-10 px-3 rounded-md border border-input bg-card text-sm"
              >
                Quay lại kiểm kê
              </button>
              <button 
                onClick={finishStocktake}
                disabled={loading || !canManageTransfers(userRole)}
                className="h-10 px-4 rounded-md bg-success text-white text-sm font-semibold disabled:opacity-50"
              >
                {loading ? 'Đang lưu...' : 'Hoàn tất kiểm kê'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
