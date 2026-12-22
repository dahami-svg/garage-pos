import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Search, ChevronDown, X } from "lucide-react";

type Option = {
  label: string;
  value: string;
  detail?: string;
};

type DropdownRect = {
  left: number;
  width: number;
  top: number;
  maxHeight: number;
  openUp: boolean;
};

/**
 * Shared searchable picker.
 *
 * The visible text always reflects the currently selected `value` while the
 * control is closed, so edit forms show the saved record instead of an empty
 * box. Focusing the control starts a fresh search (full option list), and
 * blurring without choosing restores the selected label.
 *
 * The results list is rendered in a portal on `document.body` with fixed
 * positioning so it is never clipped by an ancestor with `overflow: hidden`
 * (detail cards, panels, scroll areas, etc.).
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
  const [rect, setRect] = useState<DropdownRect | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputWrapRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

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

  // Position the portal against the input, flipping above when there is not
  // enough room below the viewport edge.
  const measure = useCallback(() => {
    const el = inputWrapRef.current;
    if (!el) return;
    const bounds = el.getBoundingClientRect();
    const gutter = 8;
    const preferred = 280;
    const spaceBelow = window.innerHeight - bounds.bottom - gutter;
    const spaceAbove = bounds.top - gutter;
    const openUp = spaceBelow < Math.min(preferred, 160) && spaceAbove > spaceBelow;
    const available = openUp ? spaceAbove : spaceBelow;
    setRect({
      left: bounds.left,
      width: bounds.width,
      top: openUp ? bounds.top : bounds.bottom,
      maxHeight: Math.max(120, Math.min(preferred, available)),
      openUp,
    });
  }, []);

  // Track viewport changes while open so the portal stays glued to the input.
  useEffect(() => {
    if (!open) return;
    measure();
    const onViewportChange = () => measure();
    window.addEventListener("scroll", onViewportChange, true);
    window.addEventListener("resize", onViewportChange);
    return () => {
      window.removeEventListener("scroll", onViewportChange, true);
      window.removeEventListener("resize", onViewportChange);
    };
  }, [open, measure]);

  // Close when clicking outside both the control and the portalled list.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (wrapperRef.current?.contains(target)) return;
      if (dropdownRef.current?.contains(target)) return;
      setOpen(false);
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

  const dropdown =
    open && rect
      ? createPortal(
          <div
            ref={dropdownRef}
            className="searchable-dropdown searchable-dropdown-portal"
            role="listbox"
            style={{
              left: rect.left,
              width: rect.width,
              top: rect.openUp ? undefined : rect.top + 4,
              bottom: rect.openUp ? window.innerHeight - rect.top + 4 : undefined,
              maxHeight: rect.maxHeight,
            }}
          >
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
                  aria-selected={String(option.value) === String(value)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectOption(option);
                  }}
                  onMouseEnter={() => setHighlightIndex(i)}
                  className={`searchable-option ${
                    highlightIndex === i ? "searchable-option-active" : ""
                  } ${String(option.value) === String(value) ? "searchable-option-selected" : ""}`}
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
          </div>,
          document.body,
        )
      : null;

  return (
    <span className="searchable-select-wrap" ref={wrapperRef}>
      <label className="job-field">
        <span>
          {label ?? placeholder}
          {required && <em>*</em>}
        </span>
        <div className="searchable-select-input-wrap" ref={inputWrapRef}>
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
              measure();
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
            autoComplete="off"
            name={`${label ?? "searchable"}-search`}
            spellCheck={false}
          />
          {(query || value) && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setQuery("");
                measure();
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
      {dropdown}
    </span>
  );
}
