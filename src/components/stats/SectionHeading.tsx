/**
 * Überschrift eines Abschnitts der Statistikseite. Steht über dem Panel statt
 * in dessen Kopfzeile, damit sich die Seite als Folge von Abschnitten liest und
 * nicht als Stapel gleichförmiger Karten.
 */
export default function SectionHeading({
    id,
    title,
    description,
    actions,
}: {
    id: string;
    title: string;
    description?: React.ReactNode;
    actions?: React.ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="min-w-0 max-w-2xl">
                <h2 id={id} className="text-xl font-semibold tracking-tight text-white text-balance">
                    {title}
                </h2>
                {description && <p className="mt-1 text-sm text-neutral-400 text-pretty">{description}</p>}
            </div>
            {actions}
        </div>
    );
}
