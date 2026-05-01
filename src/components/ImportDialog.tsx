import { useRef, useState, type ChangeEvent } from 'react';
import { Upload, FileSpreadsheet, AlertTriangle, CheckCircle2, X, Download, Loader2 } from 'lucide-react';
import { readFileAsCSV, type ParsedRow } from '../lib/csvImport';

interface ImportDialogProps {
  title: string;
  description?: string;
  /** Column headers expected in CSV (for display) */
  expectedColumns: string[];
  /** Called with parsed rows. Return number of successfully imported rows, or throw. */
  onImport: (rows: ParsedRow[]) => Promise<number>;
  /** Optional: download template handler */
  onDownloadTemplate?: () => void;
  onClose: () => void;
}

export function ImportDialog({
  title,
  description,
  expectedColumns,
  onImport,
  onDownloadTemplate,
  onClose,
}: ImportDialogProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<number | null>(null);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResult(null);
    setFileName(file.name);

    if (!file.name.match(/\.(csv|txt|tsv)$/i)) {
      setError('Chỉ hỗ trợ file CSV/TXT. Hãy mở file Excel và Save As CSV (UTF-8).');
      return;
    }

    try {
      const parsed = await readFileAsCSV(file);
      if (parsed.length === 0) {
        setError('File rỗng hoặc không có dữ liệu.');
        return;
      }
      setRows(parsed);
    } catch (err) {
      setError('Không đọc được file. Kiểm tra encoding (UTF-8).');
    }
  };

  const doImport = async () => {
    setBusy(true);
    setError(null);
    try {
      const count = await onImport(rows);
      setResult(count);
    } catch (err: any) {
      setError(err?.message ?? 'Import thất bại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-lg w-full max-w-xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="font-semibold text-base inline-flex items-center gap-2">
            <Upload className="h-5 w-5 text-primary" /> {title}
          </h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {description && <p className="text-sm text-muted-foreground">{description}</p>}

          {/* Expected columns */}
          <div className="bg-muted/40 rounded-lg p-3">
            <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">Cột yêu cầu trong file CSV:</div>
            <div className="flex flex-wrap gap-1.5">
              {expectedColumns.map((col) => (
                <span key={col} className="text-xs bg-background border border-border px-2 py-0.5 rounded mono">{col}</span>
              ))}
            </div>
          </div>

          {/* Template download */}
          {onDownloadTemplate && (
            <button onClick={onDownloadTemplate} className="inline-flex items-center gap-2 text-xs text-primary font-medium hover:underline">
              <Download className="h-3.5 w-3.5" /> Tải mẫu CSV
            </button>
          )}

          {/* File picker */}
          <div
            onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 transition-colors"
          >
            <FileSpreadsheet className="h-10 w-10 mx-auto text-muted-foreground/50 mb-2" />
            <p className="text-sm font-medium">{fileName || 'Nhấp để chọn file CSV'}</p>
            <p className="text-xs text-muted-foreground mt-1">Hỗ trợ CSV, TXT (UTF-8). Mở Excel → Save As → CSV UTF-8.</p>
            <input ref={fileRef} type="file" accept=".csv,.txt,.tsv" className="hidden" onChange={handleFile} />
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-start gap-2 bg-danger/10 border border-danger/20 text-danger rounded-md px-3 py-2 text-sm">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" /> {error}
            </div>
          )}

          {/* Preview */}
          {rows.length > 0 && !result && (
            <div>
              <div className="text-xs font-semibold text-muted-foreground mb-1">
                Xem trước: {rows.length} dòng — {Object.keys(rows[0]).length} cột
              </div>
              <div className="overflow-x-auto border border-border rounded-md max-h-[200px]">
                <table className="text-xs w-full">
                  <thead className="bg-muted/40 sticky top-0">
                    <tr>
                      <th className="px-2 py-1 text-left text-muted-foreground">#</th>
                      {Object.keys(rows[0]).slice(0, 8).map((h) => (
                        <th key={h} className="px-2 py-1 text-left text-muted-foreground truncate max-w-[120px]">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 5).map((r, i) => (
                      <tr key={i} className="border-t border-border">
                        <td className="px-2 py-1 text-muted-foreground">{i + 1}</td>
                        {Object.values(r).slice(0, 8).map((v, j) => (
                          <td key={j} className="px-2 py-1 truncate max-w-[120px]">{v}</td>
                        ))}
                      </tr>
                    ))}
                    {rows.length > 5 && (
                      <tr><td colSpan={9} className="px-2 py-1 text-center text-muted-foreground">…và {rows.length - 5} dòng nữa</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Success */}
          {result !== null && (
            <div className="flex items-center gap-2 bg-success/10 border border-success/20 text-success rounded-md px-3 py-2 text-sm">
              <CheckCircle2 className="h-4 w-4" /> Đã import thành công {result} dòng.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border flex justify-end gap-2">
          <button onClick={onClose} className="h-10 px-3 rounded-md border border-input text-sm">
            {result !== null ? 'Đóng' : 'Huỷ'}
          </button>
          {rows.length > 0 && result === null && (
            <button onClick={doImport} disabled={busy} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50 inline-flex items-center gap-2">
              {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Đang import…</> : <><Upload className="h-4 w-4" /> Import {rows.length} dòng</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
