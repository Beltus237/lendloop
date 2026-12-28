interface PillGroupProps<Value extends string> {
  /** Names the group for screen readers. */
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value | undefined;
  onChange: (value: Value) => void;
}

/** A row of choices where one is active. Scrolls sideways on phones. */
export function PillGroup<Value extends string>({ label, options, value, onChange }: PillGroupProps<Value>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0"
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(option.value)}
            className={`min-h-10 cursor-pointer rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
              isSelected ? "border-brand bg-brand text-white" : "border-line bg-surface hover:border-control"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
