  /* ============================================================
   * 2. Config & State
   * ============================================================ */
  const CONFIG = {
    QUERY_ENDPOINT: 'https://jebar-data.vercel.app/api/query',
    API_KEY_STORAGE_KEY: 'dhis-analytics-api-key',
    MAIN_TITLE: 'Malaria Testing - Southwest Ethiopia Region'
  };

  const state = {
    apiKey: '',
    orgs: [], records: [], joined: [],
    orgByUid: new Map(),
    uniqueTypes: [], uniqueOwnerships: [], uniquePeriods: [],
    filters: {
      types: new Set(),
      ownerships: new Set(),
      periods: new Set(),
      search: '',
      minPos: null,
      maxPos: null
    },
    groupBy: 'type',
    groupSort: 'sum_tested',
    pivotRows: 'type',
    pivotCols: 'period',
    pivotValue: 'tested',
    activeTab: 'data',
    db: { 'is-connect': false }
  };
  
  window.CONFIG = CONFIG;
  window.state = state;