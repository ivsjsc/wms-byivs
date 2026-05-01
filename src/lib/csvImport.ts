/**
 * CSV/Excel import utility.
 * Handles UTF-8 BOM, quoted fields, and common Vietnamese Excel exports.
 * No external dependencies — works with plain CSV files.
 */

export interface ParsedRow {
  [key: string]: string;
}

/** Parse a CSV string into an array of objects keyed by header names */
export function parseCSV(text: string): ParsedRow[] {
  // Strip UTF-8 BOM
  const cleaned = text.replace(/^﻿/, '');
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];

  const headers = parseLine(lines[0]).map((h) => h.trim());
  const rows: ParsedRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseLine(lines[i]);
    const row: ParsedRow = {};
    headers.forEach((h, j) => {
      row[h] = (values[j] ?? '').trim();
    });
    rows.push(row);
  }
  return rows;
}

function parseLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',' || ch === ';' || ch === '\t') {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current);
  return result;
}

/** Read a File (from <input type="file">) and parse as CSV */
export function readFileAsCSV(file: File): Promise<ParsedRow[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = reader.result as string;
        resolve(parseCSV(text));
      } catch (e) {
        reject(e);
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file, 'UTF-8');
  });
}

/** Map header aliases to normalize Vietnamese column names */
export function normalizeHeaders(row: ParsedRow, aliases: Record<string, string[]>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, names] of Object.entries(aliases)) {
    for (const name of names) {
      const lower = name.toLowerCase();
      const match = Object.keys(row).find((k) => k.toLowerCase() === lower || k.toLowerCase().includes(lower));
      if (match && row[match]) {
        result[key] = row[match];
        break;
      }
    }
  }
  return result;
}

/** Standard column aliases for product import */
export const PRODUCT_ALIASES: Record<string, string[]> = {
  sku: ['SKU', 'Mã SKU', 'Mã hàng', 'Mã SP', 'Ma hang', 'Product Code', 'Code'],
  name: ['Tên', 'Tên hàng', 'Tên SP', 'Ten hang', 'Product Name', 'Name'],
  barcode: ['Barcode', 'Mã vạch', 'Ma vach', 'EAN'],
  unit: ['Đơn vị', 'ĐVT', 'Don vi', 'Unit'],
  category: ['Nhóm', 'Nhóm hàng', 'Nhom', 'Category', 'Group'],
  cost: ['Giá vốn', 'Gia von', 'Cost', 'Giá nhập'],
  price: ['Giá bán', 'Gia ban', 'Price', 'Sell Price'],
  qty: ['Tồn', 'SL', 'Số lượng', 'Qty', 'Quantity', 'Stock'],
};

/** Standard column aliases for transaction items */
export const ITEM_ALIASES: Record<string, string[]> = {
  sku: ['SKU', 'Mã SKU', 'Mã hàng', 'Ma hang', 'Code'],
  name: ['Tên', 'Tên hàng', 'Ten hang', 'Name'],
  qty: ['SL', 'Số lượng', 'Qty', 'Quantity'],
  cost: ['Giá', 'Đơn giá', 'Giá vốn', 'Price', 'Cost', 'Unit Price'],
  lot: ['Lot', 'Lô', 'Batch'],
};

/** Standard column aliases for order import */
export const ORDER_ALIASES: Record<string, string[]> = {
  customer: ['Khách', 'Khách hàng', 'Customer', 'Tên KH'],
  phone: ['SĐT', 'Điện thoại', 'Phone', 'Tel'],
  address: ['Địa chỉ', 'Address'],
  source: ['Nguồn', 'Source', 'Kênh'],
  sku: ['SKU', 'Mã hàng'],
  name: ['Tên hàng', 'Name'],
  qty: ['SL', 'Số lượng', 'Qty'],
  price: ['Giá', 'Đơn giá', 'Price'],
};

/** Download a sample template CSV */
export function downloadTemplate(filename: string, headers: string[], sampleRows: string[][] = []) {
  const BOM = '﻿';
  const content = [headers.join(','), ...sampleRows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
  const blob = new Blob([BOM + content], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}
