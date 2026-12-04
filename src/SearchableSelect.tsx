import { useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { Search, ChevronDown, X } from "lucide-react";

type Option = {
  label: string;
  value: string;
  detail?: string;
};

export function SearchableSelect({
  value,
  onChange,
  options,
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

  const filtered = useMemo(() => {
    const term = query.toLowerCase().trim();
    if (!term) return options.slice(0, 20);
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
    if (e.key === "Enter" && e.target) {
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
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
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
          {placeholder}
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
            onFocus={() => setOpen(true)}
            onBlur={(e: FocusEvent<HTMLInputElement>) => {
              // Delay close so click on option registers
              setTimeout(() => setOpen(false), 150);
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled}
            className={`searchable-select-input ${
              error ? "input-error" : ""
            }`}
          />
          {query && open && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="searchable-clear"
              aria-label="Clear"
            >
              <X size={14} />
            </button>
          )}
        </div>
        {error && <small className="error-copy">{error}</small>}
      </label>
      {open && !loading && (
        <div className="searchable-dropdown">
          {filtered.length === 0 ? (
            <div className="searchable-empty">{noResultsMessage}</div>
          ) : (
            filtered.map((option, i) => (
              <button
                key={option.value}
                type="button"
                onClick={() => selectOption(option)}
                onMouseEnter={() => setHighlightIndex(i)}
                className={`searchable-option ${
                  highlightIndex === i ? "searchable-option-active" : ""
                }`}
              >
                <div className="searchable-option-main">
                  <strong>{option.label}</strong>
                  {option.value && <span className="searchable-option-value">{option.value}</span>}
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
