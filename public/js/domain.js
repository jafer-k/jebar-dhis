  /* ============================================================
   * 4. Domain (filtering & aggregation)
   * ============================================================ */
  const Domain = (() => {
    function rowPositivity(r) {
      if (r.tested === null || r.tested === 0 || r.positive === null) return null;
      return (r.positive / r.tested) * 100;
    }

    function matchesFilters(r, opts) {
      const f = state.filters;
      const ignoreType = opts && opts.ignoreType;
      if (!ignoreType && f.types.size > 0 && !f.types.has(r.type)) return false;
      if (f.ownerships.size > 0 && !f.ownerships.has(r.ownership)) return false;
      if (f.periods.size > 0 && !f.periods.has(r.period)) return false;
      if (f.search) {
        const s = f.search.toLowerCase();
        if (!(r.name.toLowerCase().includes(s) || r.uid.toLowerCase().includes(s))) return false;
      }
      if (f.minPos !== null || f.maxPos !== null) {
        const pos = rowPositivity(r);
        if (pos === null) return false;
        if (f.minPos !== null && pos < f.minPos) return false;
        if (f.maxPos !== null && pos > f.maxPos) return false;
      }
      return true;
    }

    function getFiltered() {
      return state.joined.filter(r => matchesFilters(r));
    }

    function getNoTypeRows() {
      return state.joined.filter(r => !r.type && matchesFilters(r, { ignoreType: true }));
    }

    function groupData(rows, key) {
      const groups = new Map();
      for (const r of rows) {
        const k = r[key] || '(none)';
        if (!groups.has(k)) {
          groups.set(k, {
            key: k, rows: 0, sum_tested: 0, sum_positive: 0,
            orgs: new Set(), periods: new Set(),
            rowPosSum: 0, rowPosCount: 0
          });
        }
        const g = groups.get(k);
        g.rows++;
        g.sum_tested += r.tested || 0;
        g.sum_positive += r.positive || 0;
        g.orgs.add(r.uid);
        g.periods.add(r.period);
        const p = rowPositivity(r);
        if (p !== null) { g.rowPosSum += p; g.rowPosCount++; }
      }
      const arr = Array.from(groups.values());
      for (const g of arr) {
        g.positivity = g.sum_tested > 0 ? (g.sum_positive / g.sum_tested * 100) : null;
        g.avg_positivity = g.rowPosCount > 0 ? (g.rowPosSum / g.rowPosCount) : null;
        g.unique_orgs = g.orgs.size;
        g.unique_periods = g.periods.size;
      }
      return arr;
    }

    /**
     * NoType rows grouped by period, each section sorted by name.
     * Sections sorted by period key.
     */
    
    function computeNoType() {
  const noTypeRows = getNoTypeRows();
  const noTypeMap = new Map(); // has name, empty type
  const noNameMap = new Map(); // no name → orphan, keyed by uid
  
  for (const r of noTypeRows) {
    const hasName = r.name && r.name.trim() !== '';
    
    if (hasName) {
      if (!noTypeMap.has(r.name)) {
        noTypeMap.set(r.name, { name: r.name, rows: 0, tested: 0, positive: 0 });
      }
      const g = noTypeMap.get(r.name);
      g.rows++;
      g.tested += r.tested || 0;
      g.positive += r.positive || 0;
    } else {
      const uid = r.uid || '(no uid)';
      if (!noNameMap.has(uid)) {
        noNameMap.set(uid, { uid, rows: 0, tested: 0, positive: 0 });
      }
      const g = noNameMap.get(uid);
      g.rows++;
      g.tested += r.tested || 0;
      g.positive += r.positive || 0;
    }
  }
  
  const summarize = (map) => {
    const rows = [...map.values()];
    return {
      rows,
      totalTested: rows.reduce((s, g) => s + g.tested, 0),
      totalPositive: rows.reduce((s, g) => s + g.positive, 0)
    };
  };
  
  const noType = summarize(noTypeMap);
  noType.rows.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  
  const noName = summarize(noNameMap);
  noName.rows.sort((a, b) => String(a.uid).localeCompare(String(b.uid)));
  
  const uniqueUids = new Set(noTypeRows.map(r => r.uid)).size;
  return { noType, noName, uniqueUids, rowCount: noTypeRows.length };
}
    
   
    function computePivot(rows) {
      if (!rows.length) return null;
      const rowBy = state.pivotRows, colBy = state.pivotCols, valueBy = state.pivotValue;
      const rowSet = new Set(), colSet = new Set();
      for (const r of rows) {
        rowSet.add(r[rowBy] || '(none)');
        colSet.add(r[colBy] || '(none)');
      }
      const rowKeys = [...rowSet].sort();
      const colKeys = [...colSet].sort();
      if (rowKeys.length > 200 || colKeys.length > 100) {
        return { tooBig: true, rowCount: rowKeys.length, colCount: colKeys.length };
      }
      const cells = new Map();
      for (const r of rows) {
        const rk = r[rowBy] || '(none)', ck = r[colBy] || '(none)';
        const key = rk + '\u0000' + ck;
        if (!cells.has(key)) cells.set(key, { tested: 0, positive: 0 });
        const c = cells.get(key);
        c.tested += r.tested || 0;
        c.positive += r.positive || 0;
      }
      const rowTotals = new Map(), colTotals = new Map();
      for (const rk of rowKeys) rowTotals.set(rk, { tested: 0, positive: 0 });
      for (const ck of colKeys) colTotals.set(ck, { tested: 0, positive: 0 });
      for (const [key, cell] of cells) {
        const [rk, ck] = key.split('\u0000');
        const rt = rowTotals.get(rk);
        rt.tested += cell.tested; rt.positive += cell.positive;
        const ct = colTotals.get(ck);
        ct.tested += cell.tested; ct.positive += cell.positive;
      }
      const grand = { tested: 0, positive: 0 };
      for (const ct of colTotals.values()) {
        grand.tested += ct.tested; grand.positive += ct.positive;
      }
      return { rowBy, colBy, valueBy, rowKeys, colKeys, cells, rowTotals, colTotals, grand };
    }

    return { rowPositivity, getFiltered, groupData, computeNoType, computePivot };
  })();
  
  window.Domain = Domain;