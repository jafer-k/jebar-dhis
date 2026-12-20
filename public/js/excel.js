/* ============================================================
 * 8. Exporters  —  XLSX via ExcelJS (lazy-loaded)
 * ============================================================ */
const Exporters = (() => {
  const { fmt, toast, download, csvEscape, sanitizeSheetName } = Utils;
  const { MAIN_TITLE } = CONFIG;

  /* ── Palette ── */
  const C = {
    teal:      'FF0F766E',
    tealLight: 'FF14B8A6',
    tealBg:    'FFCCFBF1',
    tealBgSft: 'FF99F6E4',
    white:     'FFFFFFFF',
    black:     'FF000000',
    grayBdr:   'FFE2E8F0'
  };

  /* ── Shared styles ── */
  const FONT_TITLE    = { name: 'Calibri', size: 16, bold: true, color: { argb: C.teal } };
  const FONT_SUBTITLE = { name: 'Calibri', size: 12, bold: true, color: { argb: C.teal } };
  const FONT_HEADER   = { name: 'Calibri', size: 11, bold: true, color: { argb: C.white } };
  const FONT_BASE     = { name: 'Calibri', size: 11 };
  const FONT_TOTAL    = { name: 'Calibri', size: 11, bold: true, color: { argb: C.teal } };

  const FILL_HEADER   = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.teal } };
  const FILL_SUBTITLE = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.tealBg } };
  const FILL_TOTAL    = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.tealBg } };

  const BDR_HEADER = {
    top:    { style: 'thin',   color: { argb: C.tealLight } },
    bottom: { style: 'medium', color: { argb: C.tealLight } },
    left:   { style: 'thin',   color: { argb: C.tealLight } },
    right:  { style: 'thin',   color: { argb: C.tealLight } }
  };
  const BDR_DATA = {
    bottom: { style: 'thin', color: { argb: C.grayBdr } },
    left:   { style: 'thin', color: { argb: C.grayBdr } },
    right:  { style: 'thin', color: { argb: C.grayBdr } }
  };
  const BDR_TOTAL = {
    top:    { style: 'medium', color: { argb: C.teal } },
    bottom: { style: 'thin',   color: { argb: C.tealBgSft } },
    left:   { style: 'thin',   color: { argb: C.tealBgSft } },
    right:  { style: 'thin',   color: { argb: C.tealBgSft } }
  };
  const BDR_TITLE    = { bottom: { style: 'medium', color: { argb: C.tealLight } } };
  const BDR_SUBTITLE = { bottom: { style: 'thin',   color: { argb: C.tealLight } } };

  /* ── Lazy-load ExcelJS ── */
  let excelJsPromise = null;
  function ensureExcelJS() {
    if (typeof ExcelJS !== 'undefined') return Promise.resolve();
    if (excelJsPromise) return excelJsPromise;
    excelJsPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { excelJsPromise = null; reject(new Error('Failed to load ExcelJS from CDN')); };
      document.head.appendChild(s);
    });
    return excelJsPromise;
  }

  /* ── Row/style helpers ── */
  function setMergedTitle(ws, rowIdx, maxCols, text) {
    if (maxCols > 1) ws.mergeCells(rowIdx, 1, rowIdx, maxCols);
    const cell = ws.getCell(rowIdx, 1);
    cell.value = text;
    cell.font = FONT_TITLE;
    cell.alignment = { horizontal: 'left', vertical: 'middle' };
    cell.border = BDR_TITLE;
    ws.getRow(rowIdx).height = 26;
  }

  function setMergedSubtitle(ws, rowIdx, maxCols, text) {
    if (maxCols > 1) ws.mergeCells(rowIdx, 1, rowIdx, maxCols);
    const cell = ws.getCell(rowIdx, 1);
    cell.value = text;
    cell.font = FONT_SUBTITLE;
    cell.fill = FILL_SUBTITLE;
    cell.alignment = { horizontal: 'left', vertical: 'middle' };
    cell.border = BDR_SUBTITLE;
    ws.getRow(rowIdx).height = 20;
  }

  function setHeaderRow(ws, rowIdx, headers) {
    for (let ci = 0; ci < headers.length; ci++) {
      const cell = ws.getCell(rowIdx, ci + 1);
      cell.value = headers[ci];
      cell.font = FONT_HEADER;
      cell.fill = FILL_HEADER;
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = BDR_HEADER;
    }
    ws.getRow(rowIdx).height = 24;
  }

  function setDataRow(ws, rowIdx, row, pctCols, isTotal) {
    for (let ci = 0; ci < row.length; ci++) {
      const cell = ws.getCell(rowIdx, ci + 1);
      const val  = row[ci];
      const pct  = pctCols[ci];

      if (val === null || val === undefined || val === '') {
        cell.value = null;
      } else if (typeof val === 'number') {
        cell.value  = val;
        cell.numFmt = pct ? '0.0"%"' : '#,##0';
      } else {
        cell.value = val;
      }

      cell.font = isTotal ? FONT_TOTAL : FONT_BASE;
      if (isTotal) cell.fill = FILL_TOTAL;
      cell.alignment = {
        horizontal: typeof val === 'number' ? 'right' : 'left',
        vertical: 'middle'
      };
      cell.border = isTotal ? BDR_TOTAL : BDR_DATA;
    }
  }

  function calcColWidth(header, values) {
    let maxLen = String(header || '').length;
    const limit = Math.min(values.length, 500);
    for (let i = 0; i < limit; i++) {
      const v = values[i];
      if (v === null || v === undefined) continue;
      const len = String(v).length;
      if (len > maxLen) maxLen = len;
    }
    if (maxLen < 5) maxLen = 5;
    return Math.min(Math.max(10, maxLen + 3), 42);
  }

  function pctColsFor(headers, isPivot) {
    return headers.map((h, ci) => {
      if (String(h).includes('%')) return true;
      if (isPivot && ci > 0) return true;
      return false;
    });
  }

  const isTotalRow = row =>
    typeof row[0] === 'string' && row[0].toLowerCase() === 'total';

  /* ── Workbook builder ── */
  async function buildWorkbook(tables) {
    // await ensureExcelJS();

    const wb = new ExcelJS.Workbook();
    wb.creator  = 'Malaria Testing';
    wb.created  = new Date();
    wb.modified = new Date();

    const used = new Set();

    for (const t of tables) {
      const base = sanitizeSheetName(t.tab || t.name).replace(/\s+/g, '');
      let sheetName = base, i = 1;
      while (used.has(sheetName)) sheetName = base + (++i);
      used.add(sheetName);

      const ws = wb.addWorksheet(sheetName);

      /* ── Section-based sheet (NoType) ── */
      if (t.sections && t.sections.length) {
        const maxCols = Math.max(...t.sections.map(s => s.headers.length));
        const allRows = t.sections.flatMap(s => s.rows);

        for (let ci = 0; ci < maxCols; ci++) {
          const header = t.sections[0].headers[ci] || '';
          const vals   = allRows.map(r => r[ci]);
          ws.getColumn(ci + 1).width = calcColWidth(header, vals);
        }

        let row = 1;
        setMergedTitle(ws, row, maxCols, MAIN_TITLE); row++;

        for (let si = 0; si < t.sections.length; si++) {
          const sec = t.sections[si];

          setMergedSubtitle(ws, row, sec.headers.length, sec.title); row++;
          setHeaderRow(ws, row, sec.headers); row++;

          const pctCols = pctColsFor(sec.headers, false);
          for (let ri = 0; ri < sec.rows.length; ri++) {
            const isTot = ri === sec.rows.length - 1 && isTotalRow(sec.rows[ri]);
            setDataRow(ws, row, sec.rows[ri], pctCols, isTot);
            row++;
          }
          if (si < t.sections.length - 1) row++; // blank row
        }

        ws.views = [{ state: 'frozen', ySplit: 1 }];
        continue;
      }

      /* ── Flat sheet ── */
      const headers  = t.headers;
      const colCount = headers.length;

      for (let ci = 0; ci < colCount; ci++) {
        const vals = t.rows.map(r => r[ci]);
        ws.getColumn(ci + 1).width = calcColWidth(headers[ci], vals);
      }

      let row = 1;
      setMergedTitle(ws, row, colCount, MAIN_TITLE); row++;
      setMergedSubtitle(ws, row, colCount, t.name); row++;
      setHeaderRow(ws, row, headers); row++;

      const pctCols = pctColsFor(headers, !!t.isPercent);
      for (let ri = 0; ri < t.rows.length; ri++) {
        const isTot = ri === t.rows.length - 1 && isTotalRow(t.rows[ri]);
        setDataRow(ws, row, t.rows[ri], pctCols, isTot);
        row++;
      }

      ws.views = [{ state: 'frozen', ySplit: 3 }];
    }

    return wb;
  }

  async function downloadWorkbook(tables, filename) {
    const wb   = await buildWorkbook(tables);
    const buf  = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /* ── Table builder (same shape as before, NoType updated) ── */
  function buildExportTables() {
    const rows = Domain.getFiltered();
    const tables = [];

    // By Type
    {
      const g = Domain.groupData(rows, 'type').sort((a, b) => b.sum_tested - a.sum_tested);
      const data = g.map(x => [
        x.key, x.sum_tested, x.sum_positive,
        x.positivity === null ? null : +x.positivity.toFixed(1)
      ]);
      const tt = g.reduce((s, x) => s + x.sum_tested, 0);
      const tp = g.reduce((s, x) => s + x.sum_positive, 0);
      data.push(['Total', tt, tp, tt > 0 ? +(tp / tt * 100).toFixed(1) : null]);
      tables.push({ name: 'By Type', tab: 'Type', headers: ['Type','Tested','Positive','Positivity %'], rows: data });
    }

    // By Ownership
    {
      const g = Domain.groupData(rows, 'ownership').sort((a, b) => b.sum_tested - a.sum_tested);
      const data = g.map(x => [
        x.key, x.sum_tested, x.sum_positive,
        x.positivity === null ? null : +x.positivity.toFixed(1)
      ]);
      const tt = g.reduce((s, x) => s + x.sum_tested, 0);
      const tp = g.reduce((s, x) => s + x.sum_positive, 0);
      data.push(['Total', tt, tp, tt > 0 ? +(tp / tt * 100).toFixed(1) : null]);
      tables.push({ name: 'By Ownership', tab: 'Own', headers: ['Ownership','Tested','Positive','Positivity %'], rows: data });
    }

    // By Period
    if (state.uniquePeriods.length > 0 && state.uniquePeriods.length <= 24) {
      const g = Domain.groupData(rows, 'period').sort((a, b) => String(a.key).localeCompare(String(b.key)));
      const data = g.map(x => [
        x.key, x.sum_tested, x.sum_positive,
        x.positivity === null ? null : +x.positivity.toFixed(1)
      ]);
      const tt = g.reduce((s, x) => s + x.sum_tested, 0);
      const tp = g.reduce((s, x) => s + x.sum_positive, 0);
      data.push(['Total', tt, tp, tt > 0 ? +(tp / tt * 100).toFixed(1) : null]);
      tables.push({ name: 'By Period', tab: 'Per', headers: ['Period','Tested','Positive','Positivity %'], rows: data });
    }

    // NoType — two sections: No Type by name, No Name by uid
    {
      const nt = Domain.computeNoType();
      const sections = [];
      const flatRows = [];

      if (nt.noType && nt.noType.rows.length > 0) {
        const sRows = nt.noType.rows.map(x => [
          x.name, x.tested, x.positive,
          x.tested > 0 ? +(x.positive / x.tested * 100).toFixed(1) : null
        ]);
        sRows.push(['Total', nt.noType.totalTested, nt.noType.totalPositive,
          nt.noType.totalTested > 0
            ? +(nt.noType.totalPositive / nt.noType.totalTested * 100).toFixed(1) : null]);
        sections.push({
          title: 'No Type',
          headers: ['Name','Tested','Positive','Positivity %'],
          rows: sRows
        });
        for (const g of nt.noType.rows) {
          flatRows.push(['No Type', g.name, g.tested, g.positive,
            g.tested > 0 ? +(g.positive / g.tested * 100).toFixed(1) : null]);
        }
      }

      if (nt.noName && nt.noName.rows.length > 0) {
        const sRows = nt.noName.rows.map(x => [
          x.uid, x.tested, x.positive,
          x.tested > 0 ? +(x.positive / x.tested * 100).toFixed(1) : null
        ]);
        sRows.push(['Total', nt.noName.totalTested, nt.noName.totalPositive,
          nt.noName.totalTested > 0
            ? +(nt.noName.totalPositive / nt.noName.totalTested * 100).toFixed(1) : null]);
        sections.push({
          title: 'No Name (orphan)',
          headers: ['UID','Tested','Positive','Positivity %'],
          rows: sRows
        });
        for (const g of nt.noName.rows) {
          flatRows.push(['No Name', g.uid, g.tested, g.positive,
            g.tested > 0 ? +(g.positive / g.tested * 100).toFixed(1) : null]);
        }
      }

      if (sections.length) {
        tables.push({
          name: 'No Type',
          tab: 'NoType',
          headers: ['Category','Name / UID','Tested','Positive','Positivity %'],
          rows: flatRows,
          sections
        });
      }
    }

    // Group by
    {
      const g = Domain.groupData(rows, state.groupBy);
      const sorted = g.slice().sort((a, b) => {
        const k = state.groupSort;
        if (k === 'key') return String(a.key).localeCompare(String(b.key));
        const av = a[k], bv = b[k];
        if (av === null || av === undefined) return 1;
        if (bv === null || bv === undefined) return -1;
        return bv - av;
      });
      const groupLabel = state.groupBy.charAt(0).toUpperCase() + state.groupBy.slice(1);
      const headers = [groupLabel, 'Tested','Positive','Positivity %','Avg Positivity %','Orgs','Periods'];
      const data = sorted.map(x => [
        x.key, x.sum_tested, x.sum_positive,
        x.positivity === null ? null : +x.positivity.toFixed(1),
        x.avg_positivity === null ? null : +x.avg_positivity.toFixed(1),
        x.unique_orgs, x.unique_periods
      ]);
      const tt = sorted.reduce((s, x) => s + x.sum_tested, 0);
      const tp = sorted.reduce((s, x) => s + x.sum_positive, 0);
      data.push(['Total', tt, tp, tt > 0 ? +(tp / tt * 100).toFixed(1) : null, null, null, null]);
      tables.push({ name: 'Group by ' + state.groupBy, tab: 'Group', headers, rows: data });
    }

    // Pivot
    {
      const p = Domain.computePivot(rows);
      if (p && !p.tooBig) {
        const rawVal = cell => {
          if (!cell) return null;
          if (p.valueBy === 'tested')   return cell.tested   === 0 ? null : cell.tested;
          if (p.valueBy === 'positive') return cell.positive === 0 ? null : cell.positive;
          if (p.valueBy === 'positivity')
            return cell.tested > 0 ? +(cell.positive / cell.tested * 100).toFixed(1) : null;
          return null;
        };
        const headers = [p.rowBy + ' / ' + p.colBy, ...p.colKeys, 'Total'];
        const data = [];
        for (const rk of p.rowKeys) {
          const row = [rk];
          for (const ck of p.colKeys) row.push(rawVal(p.cells.get(rk + '\u0000' + ck)));
          row.push(rawVal(p.rowTotals.get(rk)));
          data.push(row);
        }
        const totalRow = ['Total'];
        for (const ck of p.colKeys) totalRow.push(rawVal(p.colTotals.get(ck)));
        totalRow.push(rawVal(p.grand));
        data.push(totalRow);
        tables.push({
          name: 'Pivot (' + p.rowBy + ' x ' + p.colBy + ')',
          tab: 'Pivot', headers, rows: data,
          isPercent: p.valueBy === 'positivity'
        });
      }
    }

    return tables;
  }

  function buildRawRowsTable() {
    const rows = Domain.getFiltered();
    if (!rows.length) return null;
    const headers = ['UID','Name','Type','Ownership','Period','Tested','Positive','Positivity %'];
    const data = rows.map(r => {
      const pos = Domain.rowPositivity(r);
      return [
        r.uid, r.name, r.type, r.ownership, r.period,
        r.tested, r.positive,
        pos === null ? null : +pos.toFixed(1)
      ];
    });
    return { name: 'Raw Filtered Rows', tab: 'Raw', headers, rows: data };
  }

  function buildAllTables() {
    const tables = buildExportTables();
    const raw = buildRawRowsTable();
    if (raw) tables.push(raw);
    return tables;
  }

  /* ── Raw exports (unchanged) ── */
  function exportCSV() {
    const rows = Domain.getFiltered();
    if (!rows.length) { toast('No rows to export'); return; }
    const header = 'uid,name,type,ownership,period,tested,positive,positivity';
    const lines = rows.map(r => {
      const pos = Domain.rowPositivity(r);
      return [
        csvEscape(r.uid), csvEscape(r.name), csvEscape(r.type), csvEscape(r.ownership),
        csvEscape(r.period),
        r.tested === null ? '' : r.tested,
        r.positive === null ? '' : r.positive,
        pos === null ? '' : pos.toFixed(1)
      ].join(',');
    });
    download([header, ...lines].join('\n'), 'dhis2-filtered.csv', 'text/csv');
    toast('Downloaded CSV (' + fmt(rows.length) + ' rows)');
  }

  function exportJSON() {
    const rows = Domain.getFiltered();
    if (!rows.length) { toast('No rows to export'); return; }
    download(JSON.stringify(rows, null, 2), 'dhis2-filtered.json', 'application/json');
    toast('Downloaded JSON (' + fmt(rows.length) + ' rows)');
  }

  function exportSQL() {
    const rows = Domain.getFiltered();
    if (!rows.length) { toast('No rows to export'); return; }
    const L = [
      '-- Requires UNIQUE constraint on (uid, period)',
      '-- CREATE TABLE IF NOT EXISTS record (uid TEXT NOT NULL, period TEXT NOT NULL, tested INTEGER, positive INTEGER, PRIMARY KEY (uid, period));',
      '', 'PRAGMA foreign_keys = ON;', 'BEGIN TRANSACTION;', ''
    ];
    const CHUNK = 400;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const slice = rows.slice(i, i + CHUNK);
      const values = slice.map(r => '  (' + [
        "'" + String(r.uid).replace(/'/g, "''") + "'",
        "'" + String(r.period).replace(/'/g, "''") + "'",
        r.tested === null ? 'NULL' : r.tested,
        r.positive === null ? 'NULL' : r.positive
      ].join(', ') + ')').join(',\n');
      L.push('INSERT INTO record (uid, period, tested, positive) VALUES\n' +
        values + '\nON CONFLICT(uid, period) DO UPDATE SET tested = excluded.tested, positive = excluded.positive;');
    }
    L.push('', 'COMMIT;');
    download(L.join('\n'), 'dhis2-filtered.sql', 'application/sql');
    toast('Downloaded SQL (' + fmt(rows.length) + ' rows)');
  }

  /* ── Tables exports ── */
  function exportTablesJSON() {
    const tables = buildExportTables();
    if (!tables.length) { toast('No tables to export'); return; }
    const out = {};
    for (const t of tables) {
      out[t.name] = t.rows.map(row => {
        const obj = {};
        t.headers.forEach((h, i) => { obj[h] = row[i]; });
        return obj;
      });
    }
    download(JSON.stringify(out, null, 2), 'dhis2-tables.json', 'application/json');
    toast('Downloaded JSON (' + tables.length + ' tables)');
  }

  function exportTablesCSV() {
    const tables = buildExportTables();
    if (!tables.length) { toast('No tables to export'); return; }
    const parts = [];
    for (const t of tables) {
      const lines = ['# ' + t.name];
      lines.push(t.headers.map(csvEscape).join(','));
      for (const row of t.rows) lines.push(row.map(csvEscape).join(','));
      parts.push(lines.join('\n'));
    }
    download(parts.join('\n\n'), 'dhis2-tables.csv', 'text/csv');
    toast('Downloaded CSV (' + tables.length + ' tables)');
  }

  async function exportTablesExcel() {
    const tables = buildExportTables();
    if (!tables.length) { toast('No tables to export'); return; }
    try {
      await downloadWorkbook(tables, 'dhis2-tables.xlsx');
      toast('Downloaded Excel (' + tables.length + ' sheets)');
    } catch (e) {
      toast('Excel export failed: ' + e.message);
      console.error(e);
    }
  }

  async function exportAllExcel() {
    const tables = buildAllTables();
    if (!tables.length) { toast('No tables to export'); return; }
    try {
      await downloadWorkbook(tables, 'malaria-testing-all.xlsx');
      toast('Downloaded ALL (' + tables.length + ' sheets)');
    } catch (e) {
      toast('Excel export failed: ' + e.message);
      console.error(e);
    }
  }

  return {
    exportCSV, exportJSON, exportSQL,
    exportTablesJSON, exportTablesCSV, exportTablesExcel,
    exportAllExcel,
    buildExportTables, buildAllTables, buildRawRowsTable,
    buildWorkbook, ensureExcelJS   // exposed for debugging
  };
})();

window.Exporters = Exporters;