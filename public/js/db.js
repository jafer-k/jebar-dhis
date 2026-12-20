  /* ============================================================
   * 10. DB connection state
   * ============================================================ */
  const DB = (() => {
    const DISABLED_TABS = ['filter', 'notype', 'group'];
    
    function set(connected) {
      const on = !!connected;
      state.db['is-connect'] = on;
      
      document.body.setAttribute('data-db-status', on ? 'connected' : 'disconnected');
      
      document.querySelectorAll('.export-btn').forEach(el => { el.disabled = !on; });
      
      document.querySelectorAll('.tab').forEach(el => {
        if (DISABLED_TABS.includes(el.dataset.tab)) el.disabled = !on;
      });
      
      if (!on) {
        const active = document.querySelector('.tab.active');
        if (active && DISABLED_TABS.includes(active.dataset.tab)) {
          UI.switchTab('data');
        }
        Dropdown.close();
      }
    }
    
    function isConnected() {
      return !!state.db['is-connect'];
    }
    
    return { set, isConnected };
  })();

window.DB = DB;
