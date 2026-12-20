  /* ============================================================
   * 9. UI helpers
   * ============================================================ */
  const UI = (() => {
    const { $, fmt, refreshIcons } = Utils;
    
    function setBadge(status, title) {
      const b = $('#badge');
      b.className = 'badge' + (status ? ' ' + status : '');
      if (title) b.title = title;
    }
    
    function setProgress(visible) {
      $('#progress').hidden = !visible;
    }
    
    function setLoadBtn(loading) {
      const btn = $('#loadBtn');
      btn.disabled = loading;
      if (loading) {
        btn.innerHTML = '<i data-lucide="loader-2" class="spin"></i><span>Loading…</span>';
      } else {
        btn.innerHTML = '<i data-lucide="database"></i><span>Load from database</span>';
      }
      refreshIcons();
    }
    
    function updateFooter() {
      const el = $('#footerStats');
      if (state.records.length) {
        el.textContent = 'Malaria Testing · ' + fmt(state.records.length) + ' records · ' +
          fmt(state.orgs.length) + ' orgs · ' + state.uniquePeriods.length + ' periods';
      } else {
        el.textContent = 'Malaria Testing · v1.0 · no data loaded';
      }
    }
    
    function switchTab(tabName) {
      state.activeTab = tabName;
      document.querySelectorAll('.tab').forEach(b => {
        b.classList.toggle('active', b.dataset.tab === tabName);
      });
      document.querySelectorAll('.panel').forEach(p => {
        p.classList.toggle('active', p.dataset.panel === tabName);
      });
    }
    
    function bindTabs() {
      document.querySelectorAll('.tab').forEach(b => {
        b.addEventListener('click', () => switchTab(b.dataset.tab));
      });
    }
    
    return { setBadge, setProgress, setLoadBtn, updateFooter, switchTab, bindTabs };
  })();
  
  window.UI = UI;