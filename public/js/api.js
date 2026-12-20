  /* ============================================================
   * 3. API
   * ============================================================ */
  const API = (() => {
    async function dbQuery(sql, apiKey) {
      const res = await fetch(CONFIG.QUERY_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey || '' },
        body: JSON.stringify({ sql })
      });
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (_) {}
      if (!res.ok) throw new Error((data && data.error) || text || ('HTTP ' + res.status));
      return data;
    }
    return { dbQuery };
  })();
  
  window.API = API;
