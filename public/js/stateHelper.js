  /* ============================================================
   * 12. Expose state helpers
   * ============================================================ */
  window.DHISAnalyticsState = state;
  window.DHISAnalytics = { state, API, Domain, Views, Filters, Exporters, UI, DB, Loader, Utils };
  
  state.buildAllTables = Exporters.buildAllTables;
  state.exportAll = Exporters.exportAllExcel;
  
  state.exportAllJSON = function() {
    const tables = Exporters.buildAllTables();
    if (!tables.length) { Utils.toast('No tables to export'); return; }
    const out = {};
    for (const t of tables) {
      out[t.name] = t.rows.map(row => {
        const obj = {};
        t.headers.forEach((h, i) => { obj[h] = row[i]; });
        return obj;
      });
    }
    Utils.download(JSON.stringify(out, null, 2), 'dhis2-all.json', 'application/json');
    Utils.toast('Downloaded ALL JSON (' + tables.length + ' tables)');
  };
  
  state.exportAllCSV = function() {
    const tables = Exporters.buildAllTables();
    if (!tables.length) { Utils.toast('No tables to export'); return; }
    const parts = [];
    for (const t of tables) {
      const lines = ['# ' + t.name];
      lines.push(t.headers.map(Utils.csvEscape).join(','));
      for (const row of t.rows) lines.push(row.map(Utils.csvEscape).join(','));
      parts.push(lines.join('\n'));
    }
    Utils.download(parts.join('\n\n'), 'dhis2-all.csv', 'text/csv');
    Utils.toast('Downloaded ALL CSV (' + tables.length + ' tables)');
  };