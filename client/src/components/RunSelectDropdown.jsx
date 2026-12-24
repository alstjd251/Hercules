import React, { useEffect, useRef, useState } from 'react';

export default function RunSelectDropdown({
  runs = [],
  activeRunId = '',
  loading = false,
  deletingRunId = '',
  onSelect,
  onDelete,
}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const selectedRun = runs.find((r) => String(r.id) === String(activeRunId));
  const triggerLabel = loading
    ? '목록 불러오는 중...'
    : selectedRun
      ? `#${selectedRun.id} · 과업 ${Number(selectedRun.labor_index ?? 0) + 1} · ${selectedRun.run_status} · HP ${selectedRun.player_hp}/${selectedRun.player_max_hp}`
      : '저장된 런 선택';

  return (
    <div className="run-select-wrap" ref={wrapperRef}>
      <button
        type="button"
        className="run-select-box"
        disabled={loading}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="run-select-text">{triggerLabel}</span>
        <span className="run-select-caret" aria-hidden="true">
          {open ? '▲' : '▼'}
        </span>
      </button>

      {open && (
        <div className="run-select-popover" role="listbox" aria-label="내 저장 런 목록">
          {runs.length === 0 ? (
            <div className="run-select-empty">저장된 런이 없습니다.</div>
          ) : (
            runs.map((run) => {
              const runIdStr = String(run.id);
              const isSelected = runIdStr === String(activeRunId);
              const isDeleting = String(deletingRunId) === runIdStr;

              return (
                <div
                  key={run.id}
                  role="option"
                  aria-selected={isSelected}
                  className={`run-select-option ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => {
                    onSelect?.(runIdStr);
                    setOpen(false);
                  }}
                >
                  <span className="run-select-option-label">
                    #{run.id} · 과업 {Number(run.labor_index ?? 0) + 1} · {run.run_status} · HP{' '}
                    {run.player_hp}/{run.player_max_hp}
                  </span>
                  <button
                    type="button"
                    className="run-select-delete"
                    disabled={isDeleting}
                    aria-label={`Run #${run.id} 삭제`}
                    title="삭제"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete?.(run.id);
                    }}
                  >
                    {isDeleting ? '…' : '×'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}