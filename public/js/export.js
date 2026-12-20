  /* ============================================================
   * 8. Exporters
   * ============================================================ */
  const Exporters = (() => {
    const { fmt, toast, download, csvEscape, xmlEscape, sanitizeSheetName } = Utils;
    const { MAIN_TITLE } = CONFIG;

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

      // By Period (sorted by period)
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

      // No Type — two sections (No Type by name, No Name by uid) + flat fallback
{
  const nt = Domain.computeNoType();
  const sections = [];
  const flatRows = [];

  if (nt.noType.rows.length > 0) {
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

  if (nt.noName.rows.length > 0) {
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
          const rawVal = (cell) => {
            if (!cell) return null;
            if (p.valueBy === 'tested') return cell.tested === 0 ? null : cell.tested;
            if (p.valueBy === 'positive') return cell.positive === 0 ? null : cell.positive;
            if (p.valueBy === 'positivity') {
              return cell.tested > 0 ? +(cell.positive / cell.tested * 100).toFixed(1) : null;
            }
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
            name: 'Pivot (' + p.rowBy + ' x ' + p.colBy + ')', tab: 'Pivot',
            headers, rows: data, isPercent: p.valueBy === 'positivity'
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

    function buildExcelXML(tables) {
      const calcColWidth = (header, values) => {
        let maxLen = String(header || '').length;
        const limit = Math.min(values.length, 500);
        for (let i = 0; i < limit; i++) {
          const v = values[i];
          if (v === null || v === undefined) continue;
          const len = String(v).length;
          if (len > maxLen) maxLen = len;
        }
        if (maxLen < 5) maxLen = 5;
        return Math.min(Math.max(60, maxLen * 7 + 12), 260);
      };

      let xml = '<?xml version="1.0"?>\n<?mso-application progid="Excel.Sheet"?>\n';
      xml += '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"\n';
      xml += ' xmlns:o="urn:schemas-microsoft-com:office:office"\n';
      xml += ' xmlns:x="urn:schemas-microsoft-com:office:excel"\n';
      xml += ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">\n';

      xml += '<Styles>\n';
      xml += '  <Style ss:ID="Default" ss:Name="Normal"><Font ss:FontName="Calibri" ss:Size="11"/></Style>\n';

      xml += '  <Style ss:ID="mainTitle">\n';
      xml += '    <Font ss:FontName="Calibri" ss:Size="16" ss:Bold="1" ss:Color="#0F766E"/>\n';
      xml += '    <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>\n';
      xml += '    <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#14B8A6"/></Borders>\n';
      xml += '  </Style>\n';

      xml += '  <Style ss:ID="subTitle">\n';
      xml += '    <Font ss:FontName="Calibri" ss:Size="12" ss:Bold="1" ss:Color="#0F766E"/>\n';
      xml += '    <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>\n';
      xml += '    <Interior ss:Color="#CCFBF1" ss:Pattern="Solid"/>\n';
      xml += '    <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#14B8A6"/></Borders>\n';
      xml += '  </Style>\n';

      xml += '  <Style ss:ID="hdr">\n';
      xml += '    <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>\n';
      xml += '    <Interior ss:Color="#0F766E" ss:Pattern="Solid"/>\n';
      xml += '    <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>\n';
      xml += '    <Borders>\n';
      xml += '      <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#14B8A6"/>\n';
      xml += '      <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#14B8A6"/>\n';
      xml += '      <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#14B8A6"/>\n';
      xml += '      <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#14B8A6"/>\n';
      xml += '    </Borders>\n';
      xml += '  </Style>\n';

      xml += '  <Style ss:ID="txt">\n';
      xml += '    <Font ss:FontName="Calibri" ss:Size="11"/>\n';
      xml += '    <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>\n';
      xml += '    <Borders>\n';
      xml += '      <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>\n';
      xml += '      <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>\n';
      xml += '      <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>\n';
      xml += '    </Borders>\n';
      xml += '  </Style>\n';

      xml += '  <Style ss:ID="num">\n';
      xml += '    <NumberFormat ss:Format="#,##0"/>\n';
      xml += '    <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>\n';
      xml += '    <Font ss:FontName="Calibri" ss:Size="11"/>\n';
      xml += '    <Borders>\n';
      xml += '      <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>\n';
      xml += '      <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>\n';
      xml += '      <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>\n';
      xml += '    </Borders>\n';
      xml += '  </Style>\n';

      xml += '  <Style ss:ID="pct">\n';
      xml += '    <NumberFormat ss:Format="0.0&quot;%&quot;"/>\n';
      xml += '    <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>\n';
      xml += '    <Font ss:FontName="Calibri" ss:Size="11"/>\n';
      xml += '    <Borders>\n';
      xml += '      <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>\n';
      xml += '      <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>\n';
      xml += '      <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>\n';
      xml += '    </Borders>\n';
      xml += '  </Style>\n';

      xml += '  <Style ss:ID="tot">\n';
      xml += '    <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#0F766E"/>\n';
      xml += '    <Interior ss:Color="#CCFBF1" ss:Pattern="Solid"/>\n';
      xml += '    <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>\n';
      xml += '    <Borders>\n';
      xml += '      <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#0F766E"/>\n';
      xml += '      <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#99F6E4"/>\n';
      xml += '      <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#99F6E4"/>\n';
      xml += '      <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#99F6E4"/>\n';
      xml += '    </Borders>\n';
      xml += '  </Style>\n';

      xml += '  <Style ss:ID="num_tot">\n';
      xml += '    <NumberFormat ss:Format="#,##0"/>\n';
      xml += '    <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>\n';
      xml += '    <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#0F766E"/>\n';
      xml += '    <Interior ss:Color="#CCFBF1" ss:Pattern="Solid"/>\n';
      xml += '    <Borders>\n';
      xml += '      <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#0F766E"/>\n';
      xml += '      <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#99F6E4"/>\n';
      xml += '      <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#99F6E4"/>\n';
      xml += '      <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#99F6E4"/>\n';
      xml += '    </Borders>\n';
      xml += '  </Style>\n';

      xml += '  <Style ss:ID="pct_tot">\n';
      xml += '    <NumberFormat ss:Format="0.0&quot;%&quot;"/>\n';
      xml += '    <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>\n';
      xml += '    <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#0F766E"/>\n';
      xml += '    <Interior ss:Color="#CCFBF1" ss:Pattern="Solid"/>\n';
      xml += '    <Borders>\n';
      xml += '      <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#0F766E"/>\n';
      xml += '      <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#99F6E4"/>\n';
      xml += '      <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#99F6E4"/>\n';
      xml += '      <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#99F6E4"/>\n';
      xml += '    </Borders>\n';
      xml += '  </Style>\n';

      xml += '</Styles>\n';

      const usedNames = new Set();
      for (const t of tables) {
        const base = sanitizeSheetName(t.tab || t.name).replace(/\s+/g, '');
        let sheetName = base;
        let i = 1;
        while (usedNames.has(sheetName)) sheetName = base + (++i);
        usedNames.add(sheetName);

        // ── Section-based sheet (NoType) ──
        if (t.sections) {
          const maxCols = Math.max(...t.sections.map(s => s.headers.length));
          const allRows = t.sections.flatMap(s => s.rows);

          xml += '<Worksheet ss:Name="' + xmlEscape(sheetName) + '">\n';
          xml += '  <Table>\n';

          for (let ci = 0; ci < maxCols; ci++) {
            const header = t.sections[0].headers[ci] || '';
            const values = allRows.map(r => r[ci]);
            xml += '    <Column ss:Width="' + calcColWidth(header, values) + '"/>\n';
          }

          // Main title row
          xml += '    <Row ss:Height="26">\n';
          xml += '      <Cell ss:StyleID="mainTitle" ss:MergeAcross="' + (maxCols - 1) + '">';
          xml += '<Data ss:Type="String">' + xmlEscape(MAIN_TITLE) + '</Data></Cell>\n';
          xml += '    </Row>\n';

          // Sections
          for (let si = 0; si < t.sections.length; si++) {
            const sec = t.sections[si];

            // Section title
            xml += '    <Row ss:Height="20">\n';
            xml += '      <Cell ss:StyleID="subTitle" ss:MergeAcross="' + (sec.headers.length - 1) + '">';
            xml += '<Data ss:Type="String">' + xmlEscape(sec.title) + '</Data></Cell>\n';
            xml += '    </Row>\n';

            // Header row
            xml += '    <Row ss:Height="24">\n';
            for (const h of sec.headers) {
              xml += '      <Cell ss:StyleID="hdr"><Data ss:Type="String">' + xmlEscape(h) + '</Data></Cell>\n';
            }
            xml += '    </Row>\n';

            // Data rows
            for (let ri = 0; ri < sec.rows.length; ri++) {
              const row = sec.rows[ri];
              const isTotal = ri === sec.rows.length - 1 &&
                              typeof row[0] === 'string' && row[0].toLowerCase() === 'total';
              xml += '    <Row>\n';
              for (let ci = 0; ci < row.length; ci++) {
                const cell = row[ci];
                const isPctCol = String(sec.headers[ci] || '').includes('%');
                if (cell === null || cell === undefined || cell === '') {
                  xml += '      <Cell ss:StyleID="' + (isTotal ? 'tot' : 'txt') + '"/>\n';
                } else if (typeof cell === 'number') {
                  const styleId = isTotal ? (isPctCol ? 'pct_tot' : 'num_tot') : (isPctCol ? 'pct' : 'num');
                  xml += '      <Cell ss:StyleID="' + styleId + '"><Data ss:Type="Number">' + cell + '</Data></Cell>\n';
                } else {
                  xml += '      <Cell ss:StyleID="' + (isTotal ? 'tot' : 'txt') + '"><Data ss:Type="String">' + xmlEscape(cell) + '</Data></Cell>\n';
                }
              }
              xml += '    </Row>\n';
            }

            if (si < t.sections.length - 1) xml += '    <Row/>\n';
          }

          xml += '  </Table>\n';
          xml += '  <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">\n';
          xml += '    <FreezePanes/>\n';
          xml += '    <FrozenNoSplit/>\n';
          xml += '    <SplitHorizontal>1</SplitHorizontal>\n';
          xml += '    <TopRowBottomPane>1</TopRowBottomPane>\n';
          xml += '    <ActivePane>2</ActivePane>\n';
          xml += '  </WorksheetOptions>\n';
          xml += '</Worksheet>\n';
          continue;
        }

        // ── Flat sheet ──
        const colIsPercent = t.headers.map((h, ci) => {
          if (String(h).includes('%')) return true;
          if (t.isPercent && ci > 0) return true;
          return false;
        });

        xml += '<Worksheet ss:Name="' + xmlEscape(sheetName) + '">\n';
        xml += '  <Table>\n';

        for (let ci = 0; ci < t.headers.length; ci++) {
          const colValues = t.rows.map(r => r[ci]);
          xml += '    <Column ss:Width="' + calcColWidth(t.headers[ci], colValues) + '"/>\n';
        }

        // Main title row
        xml += '    <Row ss:Height="26">\n';
        xml += '      <Cell ss:StyleID="mainTitle" ss:MergeAcross="' + (t.headers.length - 1) + '">';
        xml += '<Data ss:Type="String">' + xmlEscape(MAIN_TITLE) + '</Data></Cell>\n';
        xml += '    </Row>\n';

        // Subtitle row
        xml += '    <Row ss:Height="20">\n';
        xml += '      <Cell ss:StyleID="subTitle" ss:MergeAcross="' + (t.headers.length - 1) + '">';
        xml += '<Data ss:Type="String">' + xmlEscape(t.name) + '</Data></Cell>\n';
        xml += '    </Row>\n';

        // Header row
        xml += '    <Row ss:Height="24">\n';
        for (const h of t.headers) {
          xml += '      <Cell ss:StyleID="hdr"><Data ss:Type="String">' + xmlEscape(h) + '</Data></Cell>\n';
        }
        xml += '    </Row>\n';

        // Data rows
        for (let ri = 0; ri < t.rows.length; ri++) {
          const row = t.rows[ri];
          const isTotal = ri === t.rows.length - 1 &&
                          typeof row[0] === 'string' && row[0].toLowerCase() === 'total';

          xml += '    <Row>\n';
          for (let ci = 0; ci < row.length; ci++) {
            const cell = row[ci];
            const isPctCol = colIsPercent[ci];

            if (cell === null || cell === undefined || cell === '') {
              const styleId = isTotal ? 'tot' : 'txt';
              xml += '      <Cell ss:StyleID="' + styleId + '"/>\n';
            } else if (typeof cell === 'number') {
              const styleId = isTotal
                ? (isPctCol ? 'pct_tot' : 'num_tot')
                : (isPctCol ? 'pct' : 'num');
              xml += '      <Cell ss:StyleID="' + styleId + '"><Data ss:Type="Number">' + cell + '</Data></Cell>\n';
            } else {
              const styleId = isTotal ? 'tot' : 'txt';
              xml += '      <Cell ss:StyleID="' + styleId + '"><Data ss:Type="String">' + xmlEscape(cell) + '</Data></Cell>\n';
            }
          }
          xml += '    </Row>\n';
        }

        xml += '  </Table>\n';

        xml += '  <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">\n';
        xml += '    <FreezePanes/>\n';
        xml += '    <FrozenNoSplit/>\n';
        xml += '    <SplitHorizontal>3</SplitHorizontal>\n';
        xml += '    <TopRowBottomPane>3</TopRowBottomPane>\n';
        xml += '    <ActivePane>2</ActivePane>\n';
        xml += '  </WorksheetOptions>\n';

        xml += '</Worksheet>\n';
      }

      xml += '</Workbook>';
      return xml;
    }

    /* ── raw exports ── */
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

    /* ── table exports ── */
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

    function exportTablesExcel() {
      const tables = buildExportTables();
      if (!tables.length) { toast('No tables to export'); return; }
      download(buildExcelXML(tables), 'dhis2-tables.xls', 'application/vnd.ms-excel');
      toast('Downloaded Excel (' + tables.length + ' sheets)');
    }

    function exportAllExcel() {
      const tables = buildAllTables();
      if (!tables.length) { toast('No tables to export'); return; }
      download(buildExcelXML(tables), 'malaria-testing-all.xls', 'application/vnd.ms-excel');
      toast('Downloaded ALL (' + tables.length + ' sheets)');
    }

    return {
      exportCSV, exportJSON, exportSQL,
      exportTablesJSON, exportTablesCSV, exportTablesExcel,
      exportAllExcel,
      buildExportTables, buildAllTables, buildRawRowsTable
    };
  })();
  
  window.Exporters = Exporters;