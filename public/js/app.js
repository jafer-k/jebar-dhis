  /* ============================================================
   * 13. Init
   * ============================================================ */
  (function initApp() {
    const { $ } = Utils;
    
    Filters.init();
    UI.bindTabs();
    
    $('#loadBtn').addEventListener('click', Loader.loadData);
    $('#apiKey').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') Loader.loadData();
    });
    
    $('#selectAllBtn').addEventListener('click', () => {
      state.filters.types = new Set(state.uniqueTypes);
      state.filters.ownerships = new Set(state.uniqueOwnerships);
      state.filters.periods = new Set(state.uniquePeriods);
      Filters.refresh();
      Views.renderAll();
    });
    
    $('#clearBtn').addEventListener('click', () => {
      state.filters.types.clear();
      state.filters.ownerships.clear();
      state.filters.periods.clear();
      state.filters.search = '';
      state.filters.minPos = null;
      state.filters.maxPos = null;
      Filters.refresh();
      Views.renderAll();
    });
    
    $('#groupBy').addEventListener('change', (e) => {
      state.groupBy = e.target.value;
      Views.renderAll();
    });
    $('#groupSort').addEventListener('change', (e) => {
      state.groupSort = e.target.value;
      Views.renderAll();
    });
    $('#pivotRows').addEventListener('change', (e) => {
      state.pivotRows = e.target.value;
      Views.renderAll();
    });
    $('#pivotValue').addEventListener('change', (e) => {
      state.pivotValue = e.target.value;
      Views.renderAll();
    });
    
    $('#exportCsv').addEventListener('click', Exporters.exportCSV);
    $('#exportJson').addEventListener('click', Exporters.exportJSON);
    $('#exportSql').addEventListener('click', Exporters.exportSQL);
    $('#exportTablesJson').addEventListener('click', Exporters.exportTablesJSON);
    $('#exportTablesCsv').addEventListener('click', Exporters.exportTablesCSV);
    $('#exportTablesExcel').addEventListener('click', Exporters.exportTablesExcel);
    $('#exportAllExcel').addEventListener('click', Exporters.exportAllExcel);
    
   $('#exportAllCsv').addEventListener('click', state.exportAllCSV);
   $('#exportAllJson').addEventListener('click', state.exportAllJSON);
    
    try {
      const saved = localStorage.getItem(CONFIG.API_KEY_STORAGE_KEY);
      if (saved) $('#apiKey').value = saved;
    } catch (_) {}
    
    DB.set(false);
    
    UI.updateFooter();
    Views.renderAll();
    Utils.refreshIcons();
  })();