  /* ============================================================
   * 1. Utils
   * ============================================================ */
  const Utils = (() => {
    const $ = s => document.querySelector(s);
    const fmt = n => Number(n).toLocaleString("en-US");
    const esc = s => String(s == null ? "" : s)
      .replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

    function refreshIcons() {
      if (typeof lucide !== 'undefined' && lucide.createIcons) {
        try { lucide.createIcons(); } catch(e) {}
      }
    }

    let toastTimer = null;
    function toast(msg) {
      const el = $('#toast');
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
    }

    function download(text, filename, mime) {
      const blob = new Blob([text], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }

    const csvEscape = (v) => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      return (s.includes(',') || s.includes('"') || s.includes('\n'))
        ? '"' + s.replace(/"/g, '""') + '"' : s;
    };

    function xmlEscape(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, c => (
        {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]
      ));
    }

    function sanitizeSheetName(name) {
      return String(name || 'Sheet').replace(/[:\\/?*\[\]]/g, ' ').trim().slice(0, 28) || 'Sheet';
    }

    return { $, fmt, esc, refreshIcons, toast, download, csvEscape, xmlEscape, sanitizeSheetName };
  })();
  window.Utils = Utils;