  /* ============================================================
   * 6. Views (render all panels)
   * ============================================================ */
  const Views = (() => {
    const { $, fmt, esc, refreshIcons } = Utils;

    function renderAll() {
      const rows = Domain.getFiltered();
      renderSummary(rows);
      renderNoType();
      renderGrouping(rows);
      renderPivot(rows);
      renderActiveSummary(rows);
    }

    function renderActiveSummary(rows) {
      const f = state.filters;
      const parts = [];
      if (f.types.size) parts.push(f.types.size + 't');
      if (f.ownerships.size) parts.push(f.ownerships.size + 'o');
      if (f.periods.size) parts.push(f.periods.size + 'p');
      $('#activeSummary').textContent =
        fmt(rows.length) + '/' + fmt(state.joined.length) +
        (parts.length ? ' · ' + parts.join(' · ') : '');
    }

    function renderSummary(rows) {
      if (!state.records.length) {
        $('#summaryTiles').innerHTML =
          '<div class="tile accent" style="grid-column:1/-1">' +
          '<div class="v">—</div><div class="l">Load data to see stats</div></div>';
        $('#breakdowns').innerHTML = '';
        return;
      }

      const totalRows = rows.length;
      const totalTested = rows.reduce((s, r) => s + (r.tested || 0), 0);
      const totalPositive = rows.reduce((s, r) => s + (r.positive || 0), 0);
      const overallPos = totalTested > 0 ? (totalPositive / totalTested * 100).toFixed(1) : '—';
      const uniqueOrgs = new Set(rows.map(r => r.uid)).size;
      const uniquePeriods = new Set(rows.map(r => r.period)).size;
      const rowPos = rows.map(Domain.rowPositivity).filter(p => p !== null);
      const avgPos = rowPos.length ? (rowPos.reduce((s, p) => s + p, 0) / rowPos.length).toFixed(1) : '—';

      const tile = (l, v, c) => `<div class="tile ${c || ''}"><div class="v">${v}</div><div class="l">${l}</div></div>`;
      let h = '';
      h += tile('Rows', fmt(totalRows), 'accent');
      h += tile('Tested', fmt(totalTested), '');
      h += tile('Positive', fmt(totalPositive), '');
      h += tile('Positivity', overallPos === '—' ? '—' : overallPos + '%', 'good');
      h += tile('Orgs', fmt(uniqueOrgs), '');
      h += tile('Periods', fmt(uniquePeriods), '');
      h += tile('Avg pos', avgPos === '—' ? '—' : avgPos + '%', '');
      h += tile('With pos%', fmt(rowPos.length), '');
      $('#summaryTiles').innerHTML = h;

      const breakdowns = [
        { title: 'By type', key: 'type', label: 'Type', data: Domain.groupData(rows, 'type') },
        { title: 'By ownership', key: 'ownership', label: 'Ownership', data: Domain.groupData(rows, 'ownership') }
      ];
      if (state.uniquePeriods.length > 0 && state.uniquePeriods.length <= 24) {
        breakdowns.push({ title: 'By period', key: 'period', label: 'Period', data: Domain.groupData(rows, 'period') });
      }

      let bh = '';
      for (const b of breakdowns) {
        const sortOverride = b.key === 'period' ? 'key' : 'sum_tested';
        bh += '<div class="tbl-title"><i data-lucide="bar-chart-2"></i>' + b.title + '</div>' +
              groupTableHTML(b.data, true, sortOverride, b.label);
      }
      $('#breakdowns').innerHTML = bh;
      refreshIcons();
    }

    function groupTableHTML(groups, compact, sortKeyOverride, keyLabel) {
      if (!groups.length) return '<div class="empty"><i data-lucide="inbox"></i>No data</div>';

      const sortKey = sortKeyOverride || (compact ? 'sum_tested' : state.groupSort);
      const label = keyLabel || 'Group';
      groups = groups.slice().sort((a, b) => {
        if (sortKey === 'key') return String(a.key).localeCompare(String(b.key));
        const av = a[sortKey], bv = b[sortKey];
        if (av === null || av === undefined) return 1;
        if (bv === null || bv === undefined) return -1;
        return bv - av;
      });

      let h = '<table class="grid-tab"><thead><tr>';
      h += '<th>' + esc(label) + '</th><th>Tested</th><th>Positive</th><th>Pos</th>';
      if (!compact) h += '<th>Avg</th><th>Orgs</th><th>Per</th>';
      h += '</tr></thead><tbody>';

      for (const g of groups) {
        h += '<tr>';
        h += '<td class="name" title="' + esc(g.key) + '">' + esc(g.key) + '</td>';
        h += '<td class="num">' + fmt(g.sum_tested) + '</td>';
        h += '<td class="num">' + fmt(g.sum_positive) + '</td>';
        h += '<td class="num">' + (g.positivity === null ? '—' : g.positivity.toFixed(1) + '%') + '</td>';
        if (!compact) {
          h += '<td class="num">' + (g.avg_positivity === null ? '—' : g.avg_positivity.toFixed(1) + '%') + '</td>';
          h += '<td class="num">' + fmt(g.unique_orgs) + '</td>';
          h += '<td class="num">' + fmt(g.unique_periods) + '</td>';
        }
        h += '</tr>';
      }

      const totalTested = groups.reduce((s, g) => s + g.sum_tested, 0);
      const totalPositive = groups.reduce((s, g) => s + g.sum_positive, 0);
      const totalPos = totalTested > 0 ? (totalPositive / totalTested * 100).toFixed(1) + '%' : '—';
      h += '<tr class="total"><td class="name">Total</td>';
      h += '<td class="num">' + fmt(totalTested) + '</td>';
      h += '<td class="num">' + fmt(totalPositive) + '</td>';
      h += '<td class="num">' + totalPos + '</td>';
      if (!compact) h += '<td class="num">—</td><td class="num">—</td><td class="num">—</td>';
      h += '</tr>';

      h += '</tbody></table>';
      return h;
    }

    function renderGrouping(rows) {
      if (!state.records.length) {
        $('#groupTable').innerHTML = '<div class="empty"><i data-lucide="inbox"></i>Load data first</div>';
        refreshIcons();
        return;
      }
      const labelMap = { type: 'Type', ownership: 'Ownership', period: 'Period', uid: 'UID', name: 'Name' };
      const label = labelMap[state.groupBy] || 'Group';
      $('#groupTable').innerHTML = groupTableHTML(
        Domain.groupData(rows, state.groupBy),
        false,
        state.groupSort,
        label
      );
    }

    /**
     * NoType panel: one section per period (tbl-title = period value),
     * rows sorted by name, no period column.
     */
    function noTypeTableHTML(group, keyLabel, keyField, highlightRed) {
  let h = '<table class="grid-tab"><thead><tr>';
  h += '<th>' + esc(keyLabel) + '</th><th>Tested</th><th>Positive</th><th>Pos</th>';
  h += '</tr></thead><tbody>';
  
  for (const g of group.rows) {
    const pos = g.tested > 0 ? (g.positive / g.tested * 100).toFixed(1) + '%' : '—';
    h += '<tr' + (highlightRed ? ' class="no-or"' : '') + '>';
    h += '<td class="name" title="' + esc(g[keyField]) + '">' + esc(g[keyField]) + '</td>';
    h += '<td class="num">' + fmt(g.tested) + '</td>';
    h += '<td class="num">' + fmt(g.positive) + '</td>';
    h += '<td class="num">' + pos + '</td>';
    h += '</tr>';
  }
  
  const sPos = group.totalTested > 0 ?
    (group.totalPositive / group.totalTested * 100).toFixed(1) + '%' :
    '—';
  h += '<tr class="total"><td class="name">Total</td>';
  h += '<td class="num">' + fmt(group.totalTested) + '</td>';
  h += '<td class="num">' + fmt(group.totalPositive) + '</td>';
  h += '<td class="num">' + sPos + '</td>';
  h += '</tr></tbody></table>';
  return h;
}

function renderNoType() {
  if (!state.records.length) {
    $('#noTypeTable').innerHTML = '<div class="empty"><i data-lucide="inbox"></i>Load data first</div>';
    refreshIcons();
    return;
  }
  
  const nt = Domain.computeNoType();
  if (!nt.rowCount) {
    $('#noTypeTable').innerHTML =
      '<div class="empty"><i data-lucide="check-circle-2"></i>All rows have a type</div>';
    refreshIcons();
    return;
  }
  
  let h = '';
  
  if (nt.noType.rows.length) {
    h += '<div class="tbl-title notype"><i data-lucide="alert-triangle"></i>No Type</div>';
    h += noTypeTableHTML(nt.noType, 'Name', 'name', false);
  }
  
  if (nt.noName.rows.length) {
    h += '<div class="tbl-title notype"><i data-lucide="user-x"></i>No Name (orphan)</div>';
    h += noTypeTableHTML(nt.noName, 'UID', 'uid', true);
  }
  
  $('#noTypeTable').innerHTML = h;
  refreshIcons();
}
   

    function renderPivot(rows) {
      if (!state.records.length) {
        $('#pivotTable').innerHTML = '<div class="empty"><i data-lucide="inbox"></i>Load data first</div>';
        refreshIcons();
        return;
      }
      const p = Domain.computePivot(rows);
      if (!p) {
        $('#pivotTable').innerHTML = '<div class="empty"><i data-lucide="inbox"></i>No data</div>';
        refreshIcons();
        return;
      }
      if (p.tooBig) {
        $('#pivotTable').innerHTML = '<div class="empty"><i data-lucide="alert-triangle"></i>' +
          'Too many rows/cols (' + p.rowCount + ' × ' + p.colCount + '). Narrow filters.</div>';
        refreshIcons();
        return;
      }

      const { rowBy, colBy, valueBy, rowKeys, colKeys, cells, rowTotals, colTotals, grand } = p;

      const val = (cell) => {
        if (!cell) return '—';
        if (valueBy === 'tested') return cell.tested === 0 ? '—' : fmt(cell.tested);
        if (valueBy === 'positive') return cell.positive === 0 ? '—' : fmt(cell.positive);
        if (valueBy === 'positivity') {
          if (!cell.tested) return '—';
          return (cell.positive / cell.tested * 100).toFixed(1) + '%';
        }
        return '—';
      };

      let h = '<table class="grid-tab"><thead><tr>';
      h += '<th>' + rowBy + ' \\ ' + colBy + '</th>';
      for (const ck of colKeys) h += '<th>' + esc(ck) + '</th>';
      h += '<th>Tot</th></tr></thead><tbody>';

      for (const rk of rowKeys) {
        h += '<tr><td class="name" title="' + esc(rk) + '">' + esc(rk) + '</td>';
        for (const ck of colKeys) {
          h += '<td class="num">' + val(cells.get(rk + '\u0000' + ck)) + '</td>';
        }
        h += '<td class="num" style="font-weight:700">' + val(rowTotals.get(rk)) + '</td></tr>';
      }

      h += '<tr class="total"><td class="name">Total</td>';
      for (const ck of colKeys) h += '<td class="num">' + val(colTotals.get(ck)) + '</td>';
      h += '<td class="num">' + val(grand) + '</td></tr>';

      h += '</tbody></table>';
      $('#pivotTable').innerHTML = h;
    }

    return { renderAll, renderSummary, renderNoType, renderGrouping, renderPivot, groupTableHTML };
  })();
  
  window.Views = Views;