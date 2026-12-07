import { useEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { Search, ChevronDown, X } from "lucide-react";

type Option = {
  label: string;
  value: string;
  detail?: string;
};

/**
 * Shared searchable picker.
 *
 * The visible text always reflects the currently selected `value` while the
 * control is closed, so edit forms show the saved record instead of an empty
 * box. Focusing the control starts a fresh search (full option list), and
 * blurring without choosing restores the selected label.
 */
export function SearchableSelect({
  value,
  onChange,
  options,
  label,
  placeholder = "Search...",
  noResultsMessage = "No results found",
  loading = false,
  disabled,
  required = false,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  label?: string;
  placeholder?: string;
  noResultsMessage?: string;
  loading?: boolean;
  disabled?: boolean;
  required?: boolean;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(
    () => options.find((option) => option.value === value),
    [options, value],
  );

  // Keep the closed control in sync with the external value (edit forms,
  // programmatic selection, options arriving after mount).
  useEffect(() => {
    if (!open) {
      setQuery(selected?.label ?? "");
    }
  }, [open, selected]);

  // Close when clicking outside so a typed-but-unselected search cannot linger.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const filtered = useMemo(() => {
    const term = query.toLowerCase().trim();
    if (!term) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(term) ||
        o.value.toLowerCase().includes(term) ||
        o.detail?.toLowerCase().includes(term),
    );
  }, [options, query]);

  const selectOption = (option: Option) => {
    onChange(option.value);
    setQuery(option.label);
    setOpen(false);
    setHighlightIndex(-1);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (filtered[highlightIndex]) {
        selectOption(filtered[highlightIndex]);
      } else if (filtered[0]) {
        selectOption(filtered[0]);
      }
      return;
    }
    if (e.key === "Escape") {
      setOpen(false);
      setQuery(selected?.label ?? "");
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setHighlightIndex((i) => Math.min(i + 1, filtered.length - 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((i) => Math.max(i - 1, -1));
      return;
    }
  };

  return (
    <span className="searchable-select-wrap" ref={wrapperRef}>
      <label className="job-field">
        <span>
          {label ?? placeholder}
          {required && <em>*</em>}
        </span>
        <div className="searchable-select-input-wrap">
          {loading ? (
            <ChevronDown className="animate-spin" size={16} />
          ) : (
            <ChevronDown size={14} />
          )}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setHighlightIndex(-1);
            }}
            onFocus={() => {
              setOpen(true);
              setQuery("");
              setHighlightIndex(-1);
            }}
            onBlur={(_e: FocusEvent<HTMLInputElement>) => {
              // Delay close so a click on an option can register first.
              setTimeout(() => setOpen(false), 150);
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled}
            className={`searchable-select-input ${error ? "input-error" : ""}`}
            aria-haspopup="listbox"
            aria-expanded={open}
          />
          {(query || value) && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setQuery("");
                setOpen(true);
                setHighlightIndex(-1);
                inputRef.current?.focus();
              }}
              className="searchable-clear"
              aria-label="Clear selection"
            >
              <X size={14} />
            </button>
          )}
        </div>
        {error && <small className="error-copy">{error}</small>}
      </label>
      {open && (
        <div className="searchable-dropdown" role="listbox">
          {loading ? (
            <div className="searchable-empty">
              <Search size={14} className="animate-spin" /> Loading…
            </div>
          ) : filtered.length === 0 ? (
            <div className="searchable-empty">
              {options.length === 0 ? noResultsMessage : "No matching records."}
            </div>
          ) : (
            filtered.map((option, i) => (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={option.value === value}
                onClick={() => selectOption(option)}
                onMouseEnter={() => setHighlightIndex(i)}
                className={`searchable-option ${
                  highlightIndex === i ? "searchable-option-active" : ""
                } ${option.value === value ? "searchable-option-selected" : ""}`}
              >
                <div className="searchable-option-main">
                  <strong>{option.label}</strong>
                  {option.value && !/^\d+$/.test(option.value) && (
                    <span className="searchable-option-value">{option.value}</span>
                  )}
                </div>
                {option.detail && (
                  <span className="searchable-option-detail">{option.detail}</span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </span>
  );
}
