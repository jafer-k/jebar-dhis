  /* ============================================================
   * 5. Dropdown component (multi-select)
   * ============================================================ */
  const Dropdown = (() => {
    let openState = null;

    function close() {
      if (!openState) return;
      openState.panel.hidden = true;
      openState.btn.setAttribute('aria-expanded', 'false');
      openState = null;
    }

    document.addEventListener('click', (e) => {
      if (!openState) return;
      const t = e.target;
      if (t && t.closest && (t.closest('.dd-btn') || t.closest('.dd-panel'))) return;
      close();
    });

    function create(container, cfg) {
      container.innerHTML = '';
      container.classList.add('dropdown');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dd-btn';
      btn.setAttribute('aria-haspopup', 'listbox');
      btn.setAttribute('aria-expanded', 'false');

      const label = document.createElement('span');
      label.className = 'dd-label';

      const caret = document.createElement('span');
      caret.className = 'dd-caret';
      caret.innerHTML = '<i data-lucide="chevron-down"></i>';

      btn.append(label, caret);

      const panel = document.createElement('div');
      panel.className = 'dd-panel';
      panel.hidden = true;

      const actions = document.createElement('div');
      actions.className = 'dd-actions';

      const allBtn = document.createElement('button');
      allBtn.type = 'button';
      allBtn.className = 'dd-act';
      allBtn.textContent = 'All';

      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'dd-act';
      clearBtn.textContent = 'Clear';

      actions.append(allBtn, clearBtn);

      const list = document.createElement('div');
      list.className = 'dd-list';

      panel.append(actions, list);
      container.append(btn, panel);

      function syncLabel() {
        const selected = cfg.getSelected();
        if (!selected.size) {
          label.textContent = cfg.allLabel;
        } else if (selected.size === 1) {
          label.textContent = [...selected][0];
        } else {
          label.textContent = selected.size + ' selected';
        }
        btn.classList.toggle('has-value', selected.size > 0);
      }

      function buildList() {
        list.innerHTML = '';
        const values = cfg.getValues();
        const selected = cfg.getSelected();
        if (!values.length) {
          const empty = document.createElement('div');
          empty.className = 'dd-empty';
          empty.textContent = 'No options';
          list.appendChild(empty);
          return;
        }
        for (const v of values) {
          const opt = document.createElement('label');
          opt.className = 'dd-opt';
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.value = v;
          cb.checked = selected.has(v);
          cb.addEventListener('change', () => {
            const sel = cfg.getSelected();
            if (cb.checked) sel.add(v); else sel.delete(v);
            syncLabel();
            cfg.onChange();
          });
          const span = document.createElement('span');
          span.textContent = v;
          opt.append(cb, span);
          list.appendChild(opt);
        }
      }

      function refresh() {
        buildList();
        syncLabel();
      }

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (openState && openState.panel === panel) { close(); return; }
        close();
        panel.hidden = false;
        openState = { panel, btn };
        btn.setAttribute('aria-expanded', 'true');
      });

      allBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sel = cfg.getSelected();
        for (const v of cfg.getValues()) sel.add(v);
        refresh();
        cfg.onChange();
      });

      clearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        cfg.getSelected().clear();
        refresh();
        cfg.onChange();
      });

      panel.addEventListener('click', (e) => e.stopPropagation());

      refresh();
      return {
        refresh,
        close: () => { if (openState && openState.panel === panel) close(); }
      };
    }

    return { create, close };
  })();
  
  window.Dropdown = Dropdown;