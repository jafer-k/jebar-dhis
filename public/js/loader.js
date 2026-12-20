  /* ============================================================
   * 11. Loader
   * ============================================================ */
  const Loader = (() => {
    const { $, fmt, toast } = Utils;

    async function loadData() {
      const apiKey = ($('#apiKey').value || '').trim();
      if (!apiKey) { toast('Enter the X-API-Key first'); $('#apiKey').focus(); return; }
      try { localStorage.setItem(CONFIG.API_KEY_STORAGE_KEY, apiKey); } catch(_) {}
      state.apiKey = apiKey;

      const loadStatus = $('#loadStatus');
      loadStatus.textContent = 'Loading…';
      loadStatus.style.color = 'var(--muted)';
      UI.setLoadBtn(true);
      UI.setBadge('loading', 'loading…');
      UI.setProgress(true);
      DB.set(false);

      try {
        const [orgsRes, recordsRes] = await Promise.all([
          API.dbQuery('SELECT uid, name, type, ownership FROM organization', apiKey),
          API.dbQuery('SELECT uid, period, tested, positive FROM record', apiKey)
        ]);

        state.orgs = (orgsRes.rows || []).map(r => ({
          uid: r.uid || '', name: r.name || '',
          type: r.type || '', ownership: r.ownership || ''
        }));
        state.records = (recordsRes.rows || []).map(r => ({
          uid: r.uid || '', period: r.period || '',
          tested: r.tested === null || r.tested === undefined ? null : Number(r.tested),
          positive: r.positive === null || r.positive === undefined ? null : Number(r.positive)
        }));

        state.orgByUid = new Map(state.orgs.map(o => [o.uid, o]));
        state.joined = state.records.map(r => {
          const org = state.orgByUid.get(r.uid);
          return {
            uid: r.uid, period: r.period, tested: r.tested, positive: r.positive,
            name: org ? org.name : '', type: org ? org.type : '', ownership: org ? org.ownership : ''
          };
        });

        state.uniqueTypes = [...new Set(state.orgs.map(o => o.type).filter(Boolean))].sort();
        state.uniqueOwnerships = [...new Set(state.orgs.map(o => o.ownership).filter(Boolean))].sort();
        state.uniquePeriods = [...new Set(state.records.map(r => r.period).filter(Boolean))].sort();

        state.filters.types = new Set();
        state.filters.ownerships = new Set();
        state.filters.periods = new Set();
        state.filters.search = '';
        state.filters.minPos = null;
        state.filters.maxPos = null;

        Filters.refresh();
        Views.renderAll();
        UI.updateFooter();

        const withData = new Set(state.records.map(r => r.uid)).size;
        const coverage = state.orgs.length ? Math.round(withData / state.orgs.length * 100) : 0;
        loadStatus.innerHTML = '✓ Loaded <strong>' + fmt(state.orgs.length) + '</strong> orgs · ' +
          '<strong>' + fmt(state.records.length) + '</strong> records · ' +
          coverage + '% orgs with data';
        loadStatus.style.color = 'var(--dark-teal)';

        UI.setBadge('ok', fmt(state.records.length) + ' rows');
        DB.set(true);
        toast('Loaded ' + fmt(state.records.length) + ' records');
        UI.switchTab('filter');
      } catch (e) {
        loadStatus.textContent = '✗ ' + e.message;
        loadStatus.style.color = '#b91c1c';
        UI.setBadge('error', 'error');
        DB.set(false);
        toast('Load failed: ' + e.message);
        console.error(e);
      } finally {
        UI.setLoadBtn(false);
        UI.setProgress(false);
      }
    }

    return { loadData };
  })();
  
  window.Loader = Loader;