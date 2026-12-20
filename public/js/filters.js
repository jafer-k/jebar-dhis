  /* ============================================================
   * 7. Filters (dropdowns)
   * ============================================================ */
  const Filters = (() => {
    const { $ } = Utils;
    const dropdowns = {};
    
    function init() {
      dropdowns.type = Dropdown.create($('#typeDropdown'), {
        getValues: () => state.uniqueTypes,
        getSelected: () => state.filters.types,
        allLabel: 'All types',
        onChange: () => Views.renderAll()
      });
      dropdowns.ownership = Dropdown.create($('#ownershipDropdown'), {
        getValues: () => state.uniqueOwnerships,
        getSelected: () => state.filters.ownerships,
        allLabel: 'All ownerships',
        onChange: () => Views.renderAll()
      });
      dropdowns.period = Dropdown.create($('#periodDropdown'), {
        getValues: () => state.uniquePeriods,
        getSelected: () => state.filters.periods,
        allLabel: 'All periods',
        onChange: () => Views.renderAll()
      });
    }
    
    function refresh() {
      dropdowns.type.refresh();
      dropdowns.ownership.refresh();
      dropdowns.period.refresh();
      $('#typeCount').textContent =
        state.uniqueTypes.length ? '(' + state.uniqueTypes.length + ')' : '';
    }
    
    return { init, refresh };
  })();
  
  window.Filters = Filters;