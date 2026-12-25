"use client";

export interface SegmentedOption<K extends string> {
    key: K;
    label: string;
    icon?: React.ReactNode;
}

/**
 * Umschalter für die Kennzahl eines Abschnitts (Karte, Rangliste, Diagramm).
 * Eine Komponente für alle, damit sich die Schalter überall gleich anfühlen.
 */
export default function SegmentedControl<K extends string>({
    label,
    options,
    value,
    onChange,
    className = "",
}: {
    /** Zugänglicher Name der Gruppe, z. B. "Kennzahl der Heatmap". */
    label: string;
    options: SegmentedOption<K>[];
    value: K;
    onChange: (key: K) => void;
    className?: string;
}) {
    return (
        <div
            role="group"
            aria-label={label}
            className={`grid w-full auto-cols-fr grid-flow-col gap-1 rounded-lg border border-white/[0.07] bg-white/[0.03] p-1 sm:inline-grid sm:w-auto ${className}`}
        >
            {options.map((option) => {
                const isActive = option.key === value;
                return (
                    <button
                        key={option.key}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onChange(option.key)}
                        className={`flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 sm:px-3 sm:text-sm ${isActive
                            ? "bg-white/[0.1] text-white shadow-sm"
                            : "text-neutral-400 hover:bg-white/[0.04] hover:text-neutral-100"
                            }`}
                    >
                        {option.icon && (
                            <span aria-hidden className={`hidden sm:inline ${isActive ? "text-white" : ""}`}>
                                {option.icon}
                            </span>
                        )}
                        {option.label}
                    </button>
                );
            })}
        </div>
    );
}
