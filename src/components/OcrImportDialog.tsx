import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Camera, Upload, X, Loader2, CheckCircle2, AlertTriangle, Trash2, Edit3, Download, Sparkles } from 'lucide-react';
import { useLang } from '../contexts/LangContext';
import Tesseract from 'tesseract.js';

/* ─── Types ────────────────────────────────────────── */
export interface OcrRow {
  sku: string;
  name: string;
  barcode: string;
  unit: string;
  category: string;
  qty: number;
  cost: number;
  price: number;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onImport: (rows: OcrRow[]) => Promise<number>;
}

type Step = 'upload' | 'processing' | 'review' | 'importing' | 'done';

/* ─── Helpers ──────────────────────────────────────── */
function parseOcrText(text: string): OcrRow[] {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const rows: OcrRow[] = [];
  let headerIdx = -1;

  // Try to find header row by looking for common keywords
  const headerKeywords = ['stt', 'mã', 'sku', 'tên', 'name', 'số lượng', 'sl', 'qty', 'đơn vị', 'barcode', 'nhóm', 'giá'];
  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const lower = lines[i].toLowerCase();
    const matchCount = headerKeywords.filter(k => lower.includes(k)).length;
    if (matchCount >= 2) {
      headerIdx = i;
      break;
    }
  }

  // Parse data rows after header
  const startIdx = headerIdx >= 0 ? headerIdx + 1 : 0;

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];
    // Split by tabs, pipes, or multiple spaces (table separators)
    const cells = line.split(/\t|\|{1,2}|(?:\s{2,})/).map(c => c.trim()).filter(Boolean);

    if (cells.length < 2) continue;

    // Skip if first cell looks like a total/sum row
    const firstLower = cells[0].toLowerCase();
    if (firstLower.includes('tổng') || firstLower.includes('total') || firstLower.includes('cộng')) continue;

    // Try to determine which cell is what
    let sku = '';
    let name = '';
    let qty = 0;
    let unit = '';
    let barcode = '';
    let category = '';
    let cost = 0;
    let price = 0;

    // If first cell is a number (STT), skip it
    let offset = 0;
    if (/^\d{1,4}$/.test(cells[0])) {
      offset = 1;
    }

    if (cells.length - offset >= 2) {
      // Heuristic: SKU is short alphanumeric, name is longer text
      const c0 = cells[offset] ?? '';
      const c1 = cells[offset + 1] ?? '';

      // If c0 looks like a SKU (short, has letters/numbers/dashes)
      if (/^[A-Za-z0-9\-_.]{2,30}$/.test(c0)) {
        sku = c0;
        name = c1;
      } else {
        // c0 might be the name, try to generate SKU
        name = c0;
        sku = c1.length < c0.length && /^[A-Za-z0-9\-_.]+$/.test(c1) ? c1 : '';
      }

      // Look for quantity (a standalone number in remaining cells)
      for (let j = offset + 2; j < cells.length; j++) {
        const val = cells[j].replace(/[,\.]/g, '').replace(/\s/g, '');
        if (/^\d+$/.test(val)) {
          const num = parseInt(val, 10);
          if (num > 0 && num < 1_000_000) {
            if (qty === 0) {
              qty = num;
            } else if (cost === 0 && num > qty) {
              cost = num;
            } else if (price === 0 && num > qty) {
              price = num;
            }
          }
        } else if (/^(cái|hộp|thùng|kg|g|lít|m|bộ|chiếc|đôi|cuộn|tấm|pcs|box|set|pack)$/i.test(cells[j])) {
          unit = cells[j];
        } else if (cells[j].length > 2 && cells[j].length < 20 && !barcode) {
          // Could be barcode or category
          if (/^\d{8,13}$/.test(cells[j])) {
            barcode = cells[j];
          } else {
            category = cells[j];
          }
        }
      }
    }

    if (!name && !sku) continue;

    // Auto-generate SKU if missing
    if (!sku && name) {
      sku = `OCR-${String(rows.length + 1).padStart(3, '0')}`;
    }
    if (!unit) unit = 'Cái';

    rows.push({ sku, name, barcode, unit, category, qty, cost, price });
  }

  return rows;
}

function downloadExcel(rows: OcrRow[], filename: string) {
  const BOM = '﻿';
  const headers = ['SKU', 'Tên hàng', 'Barcode', 'Đơn vị', 'Nhóm', 'Số lượng', 'Giá vốn', 'Giá bán'];
  const csvRows = rows.map(r =>
    [r.sku, r.name, r.barcode, r.unit, r.category, String(r.qty), String(r.cost), String(r.price)]
      .map(c => `"${c.replace(/"/g, '""')}"`)
      .join(',')
  );
  const csv = BOM + headers.join(',') + '\n' + csvRows.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

/* ─── Component ────────────────────────────────────── */
export default function OcrImportDialog({ open, onClose, onImport }: Props) {
  const { lang } = useLang();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>('upload');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [rawText, setRawText] = useState('');
  const [rows, setRows] = useState<OcrRow[]>([]);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [importCount, setImportCount] = useState(0);
  const [error, setError] = useState('');

  // Reset on open
  useEffect(() => {
    if (open) {
      setStep('upload');
      setImageUrl(null);
      setProgress(0);
      setRawText('');
      setRows([]);
      setEditingIdx(null);
      setImportCount(0);
      setError('');
    }
  }, [open]);

  const processImage = useCallback(async (file: File) => {
    setError('');
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setStep('processing');
    setProgress(0);

    try {
      const result = await Tesseract.recognize(file, 'vie+eng', {
        logger: (m: any) => {
          if (m.status === 'recognizing text') {
            setProgress(Math.round((m.progress ?? 0) * 100));
          }
        },
      });

      const text = result.data.text;
      setRawText(text);
      const parsed = parseOcrText(text);
      setRows(parsed);
      setStep('review');
    } catch (e: any) {
      console.error('OCR error:', e);
      setError(lang === 'vi' ? 'Lỗi nhận dạng ảnh. Vui lòng thử lại.' : 'Image recognition error. Please try again.');
      setStep('upload');
    }
  }, [lang]);

  const handleFile = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processImage(file);
    // Reset input so same file can be selected again
    e.target.value = '';
  }, [processImage]);

  const handleDrop = useCallback((e: DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      processImage(file);
    }
  }, [processImage]);

  const updateRow = (idx: number, field: keyof OcrRow, value: string | number) => {
    setRows(prev => prev.map((r, i) => i === idx ? { ...r, [field]: value } : r));
  };

  const deleteRow = (idx: number) => {
    setRows(prev => prev.filter((_, i) => i !== idx));
    setEditingIdx(null);
  };

  const doImport = async () => {
    if (rows.length === 0) return;
    setStep('importing');
    setError('');
    try {
      const count = await onImport(rows);
      setImportCount(count);
      setStep('done');
    } catch (e: any) {
      setError(e.message || 'Import failed');
      setStep('review');
    }
  };

  if (!open) return null;

  const vi = lang === 'vi';

  return (
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative mx-auto mt-[5vh] w-[calc(100%-32px)] max-w-3xl max-h-[90vh] bg-card border border-border rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-primary" />
            <h2 className="font-semibold text-base">
              {vi ? 'Nhận dạng ảnh → Nhập kho' : 'Image OCR → Import Stock'}
            </h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-md hover:bg-muted text-muted-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* Step: Upload */}
          {step === 'upload' && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {vi
                  ? 'Chụp ảnh hoặc upload bảng kiểm kê hàng hoá. Hệ thống sẽ tự nhận dạng các cột (Mã hàng, Tên, Số lượng, Đơn vị...) và chuyển thành dữ liệu.'
                  : 'Take a photo or upload an inventory count sheet. The system will auto-detect columns (SKU, Name, Qty, Unit...) and convert to data.'}
              </p>

              <div
                className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 hover:bg-muted/20 transition-colors cursor-pointer"
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                <p className="text-sm font-medium">{vi ? 'Kéo thả ảnh vào đây hoặc nhấn để chọn' : 'Drag & drop image here or click to select'}</p>
                <p className="text-xs text-muted-foreground mt-1">PNG, JPG, JPEG, WEBP</p>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-border" />
                <span className="text-xs text-muted-foreground">{vi ? 'hoặc' : 'or'}</span>
                <div className="flex-1 h-px bg-border" />
              </div>

              <button
                onClick={() => cameraInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 h-12 rounded-lg border border-input bg-card hover:bg-muted text-sm font-medium transition-colors"
              >
                <Camera className="h-5 w-5 text-primary" />
                {vi ? 'Chụp ảnh từ camera' : 'Take photo from camera'}
              </button>

              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
              <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFile} />

              {error && (
                <div className="flex items-center gap-2 text-sm text-danger bg-danger/10 rounded-lg px-3 py-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {error}
                </div>
              )}

              {/* Paid option hint */}
              <div className="bg-primary/5 border border-primary/10 rounded-lg p-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-primary mb-1">
                  <Sparkles className="h-3.5 w-3.5" />
                  {vi ? 'Nâng cao (sắp ra mắt)' : 'Advanced (coming soon)'}
                </div>
                <p className="text-xs text-muted-foreground">
                  {vi
                    ? 'Phiên bản nâng cao sử dụng Google Cloud Vision AI cho độ chính xác cao hơn với chữ viết tay, bảng phức tạp, ảnh chụp nghiêng. Liên hệ admin để kích hoạt.'
                    : 'Advanced version uses Google Cloud Vision AI for higher accuracy with handwriting, complex tables, skewed photos. Contact admin to activate.'}
                </p>
              </div>
            </div>
          )}

          {/* Step: Processing */}
          {step === 'processing' && (
            <div className="text-center py-8 space-y-4">
              {imageUrl && (
                <img src={imageUrl} alt="Source" className="max-h-48 mx-auto rounded-lg border border-border object-contain" />
              )}
              <div className="space-y-2">
                <Loader2 className="h-8 w-8 mx-auto text-primary animate-spin" />
                <p className="text-sm font-medium">{vi ? 'Đang nhận dạng văn bản...' : 'Recognizing text...'}</p>
                <div className="w-48 mx-auto bg-muted rounded-full h-2 overflow-hidden">
                  <div className="h-full bg-primary rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>
                <p className="text-xs text-muted-foreground">{progress}%</p>
              </div>
            </div>
          )}

          {/* Step: Review */}
          {step === 'review' && (
            <div className="space-y-4">
              {/* Image preview */}
              {imageUrl && (
                <div className="flex gap-4">
                  <img src={imageUrl} alt="Source" className="h-24 rounded-lg border border-border object-contain shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium mb-1">
                      {vi ? `Nhận dạng được ${rows.length} dòng dữ liệu` : `Detected ${rows.length} data rows`}
                    </p>
                    <p className="text-xs text-muted-foreground mb-2">
                      {vi ? 'Kiểm tra và chỉnh sửa trước khi import vào hệ thống.' : 'Review and edit before importing into system.'}
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => { setStep('upload'); setImageUrl(null); setRows([]); }}
                        className="text-xs px-2 py-1 rounded border border-input hover:bg-muted"
                      >
                        {vi ? 'Chọn ảnh khác' : 'Choose another'}
                      </button>
                      <button
                        onClick={() => downloadExcel(rows, `ocr-import_${new Date().toISOString().slice(0, 10)}.csv`)}
                        className="text-xs px-2 py-1 rounded border border-input hover:bg-muted inline-flex items-center gap-1"
                      >
                        <Download className="h-3 w-3" />
                        {vi ? 'Tải CSV' : 'Download CSV'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 text-sm text-danger bg-danger/10 rounded-lg px-3 py-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {error}
                </div>
              )}

              {rows.length === 0 ? (
                <div className="text-center py-6 text-sm text-muted-foreground">
                  <AlertTriangle className="h-8 w-8 mx-auto mb-2 text-warning" />
                  <p>{vi ? 'Không nhận dạng được dữ liệu bảng từ ảnh.' : 'Could not detect table data from image.'}</p>
                  <p className="text-xs mt-1">{vi ? 'Hãy thử chụp rõ hơn hoặc dùng ảnh có bảng kẻ rõ ràng.' : 'Try a clearer photo or one with clearly lined tables.'}</p>
                </div>
              ) : (
                <div className="border border-border rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-muted/50 border-b border-border">
                          <th className="px-2 py-2 text-left font-semibold w-8">#</th>
                          <th className="px-2 py-2 text-left font-semibold min-w-[100px]">SKU</th>
                          <th className="px-2 py-2 text-left font-semibold min-w-[160px]">{vi ? 'Tên hàng' : 'Name'}</th>
                          <th className="px-2 py-2 text-left font-semibold min-w-[80px]">{vi ? 'Đơn vị' : 'Unit'}</th>
                          <th className="px-2 py-2 text-right font-semibold min-w-[60px]">{vi ? 'SL' : 'Qty'}</th>
                          <th className="px-2 py-2 text-left font-semibold min-w-[80px]">{vi ? 'Nhóm' : 'Category'}</th>
                          <th className="px-2 py-2 text-center font-semibold w-16"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r, i) => (
                          <tr key={i} className="border-b border-border last:border-0 hover:bg-muted/20">
                            <td className="px-2 py-1.5 text-muted-foreground">{i + 1}</td>
                            <td className="px-2 py-1.5">
                              {editingIdx === i ? (
                                <input value={r.sku} onChange={e => updateRow(i, 'sku', e.target.value)} className="w-full px-1.5 py-0.5 border border-input rounded text-xs bg-background" />
                              ) : (
                                <span className="mono font-medium">{r.sku}</span>
                              )}
                            </td>
                            <td className="px-2 py-1.5">
                              {editingIdx === i ? (
                                <input value={r.name} onChange={e => updateRow(i, 'name', e.target.value)} className="w-full px-1.5 py-0.5 border border-input rounded text-xs bg-background" />
                              ) : (
                                <span>{r.name}</span>
                              )}
                            </td>
                            <td className="px-2 py-1.5">
                              {editingIdx === i ? (
                                <input value={r.unit} onChange={e => updateRow(i, 'unit', e.target.value)} className="w-full px-1.5 py-0.5 border border-input rounded text-xs bg-background" />
                              ) : (
                                <span>{r.unit}</span>
                              )}
                            </td>
                            <td className="px-2 py-1.5 text-right">
                              {editingIdx === i ? (
                                <input type="number" value={r.qty} onChange={e => updateRow(i, 'qty', Number(e.target.value) || 0)} className="w-16 px-1.5 py-0.5 border border-input rounded text-xs bg-background text-right" />
                              ) : (
                                <span className="tabular">{r.qty}</span>
                              )}
                            </td>
                            <td className="px-2 py-1.5">
                              {editingIdx === i ? (
                                <input value={r.category} onChange={e => updateRow(i, 'category', e.target.value)} className="w-full px-1.5 py-0.5 border border-input rounded text-xs bg-background" />
                              ) : (
                                <span className="text-muted-foreground">{r.category || '—'}</span>
                              )}
                            </td>
                            <td className="px-2 py-1.5 text-center">
                              <div className="flex items-center gap-1 justify-center">
                                <button
                                  onClick={() => setEditingIdx(editingIdx === i ? null : i)}
                                  className={`p-1 rounded hover:bg-muted ${editingIdx === i ? 'text-primary' : 'text-muted-foreground'}`}
                                  title={vi ? 'Sửa' : 'Edit'}
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() => deleteRow(i)}
                                  className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-danger"
                                  title={vi ? 'Xoá' : 'Delete'}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Raw OCR text (collapsible) */}
              {rawText && (
                <details className="text-xs">
                  <summary className="text-muted-foreground cursor-pointer hover:text-foreground">
                    {vi ? 'Xem văn bản OCR gốc' : 'View raw OCR text'}
                  </summary>
                  <pre className="mt-2 p-3 bg-muted/50 rounded-lg overflow-x-auto whitespace-pre-wrap text-[11px] max-h-40 overflow-y-auto">{rawText}</pre>
                </details>
              )}
            </div>
          )}

          {/* Step: Importing */}
          {step === 'importing' && (
            <div className="text-center py-8 space-y-3">
              <Loader2 className="h-8 w-8 mx-auto text-primary animate-spin" />
              <p className="text-sm font-medium">{vi ? 'Đang import dữ liệu...' : 'Importing data...'}</p>
              <p className="text-xs text-muted-foreground">{vi ? `${rows.length} sản phẩm` : `${rows.length} products`}</p>
            </div>
          )}

          {/* Step: Done */}
          {step === 'done' && (
            <div className="text-center py-8 space-y-3">
              <CheckCircle2 className="h-12 w-12 mx-auto text-success" />
              <p className="text-lg font-semibold">{vi ? 'Import thành công!' : 'Import successful!'}</p>
              <p className="text-sm text-muted-foreground">
                {vi ? `Đã nhập ${importCount} sản phẩm vào kho.` : `Imported ${importCount} products into inventory.`}
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button onClick={onClose} className="h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium">
                  {vi ? 'Đóng' : 'Close'}
                </button>
                <button
                  onClick={() => { setStep('upload'); setImageUrl(null); setRows([]); }}
                  className="h-9 px-4 rounded-md border border-input text-sm"
                >
                  {vi ? 'Nhận dạng thêm' : 'Scan another'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {step === 'review' && rows.length > 0 && (
          <div className="px-5 py-3 border-t border-border flex items-center gap-3 shrink-0">
            <span className="text-xs text-muted-foreground flex-1">
              {vi ? `${rows.length} dòng sẽ được import` : `${rows.length} rows will be imported`}
            </span>
            <button onClick={onClose} className="h-9 px-3 rounded-md border border-input text-sm">
              {vi ? 'Huỷ' : 'Cancel'}
            </button>
            <button
              onClick={doImport}
              className="h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium inline-flex items-center gap-2"
            >
              <Upload className="h-4 w-4" />
              {vi ? `Import ${rows.length} sản phẩm` : `Import ${rows.length} products`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
