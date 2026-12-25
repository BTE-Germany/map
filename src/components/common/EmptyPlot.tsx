/**
 * Ein unbebautes Grundstück auf der Karte: Straßenraster mit gestrichelter
 * Regionsgrenze. Das Bild für alle Seiten, auf denen es nichts zu sehen gibt.
 */
export default function EmptyPlot({ className = "" }: { className?: string }) {
    return (
        <svg viewBox="0 0 400 220" fill="none" aria-hidden className={className}>
            <rect width="400" height="220" rx="16" fill="#1b1b1b" />
            <g stroke="#2e2e2e" strokeLinecap="round">
                <path d="M-10 62 C90 48 160 84 250 66 S380 40 412 52" strokeWidth="9" />
                <path d="M96 -10 C104 70 84 140 110 232" strokeWidth="7" />
                <path d="M296 -10 C288 60 316 150 300 232" strokeWidth="7" />
                <path d="M-10 176 C80 166 210 190 412 168" strokeWidth="5" />
                <path d="M200 74 L206 178" strokeWidth="3" />
            </g>
            <g fill="#262626">
                <rect x="22" y="84" width="26" height="18" rx="2" />
                <rect x="54" y="90" width="20" height="26" rx="2" />
                <rect x="24" y="118" width="34" height="16" rx="2" />
                <rect x="326" y="78" width="28" height="22" rx="2" />
                <rect x="330" y="112" width="18" height="30" rx="2" />
                <rect x="360" y="84" width="20" height="34" rx="2" />
                <rect x="130" y="16" width="38" height="18" rx="2" />
                <rect x="222" y="14" width="24" height="26" rx="2" />
            </g>
            <path
                d="M132 92 L188 84 L276 92 L284 152 L214 166 L138 158 Z"
                fill="#f97316"
                fillOpacity="0.14"
                stroke="#f97316"
                strokeWidth="2"
                strokeDasharray="7 6"
                strokeLinejoin="round"
            />
        </svg>
    );
}
