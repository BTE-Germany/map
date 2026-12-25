export default function LegalBar() {
    return (
        // The full-width strip is only a positioning frame — it must let map
        // gestures through, or it swallows a band across the bottom of the map.
        <div className={"absolute bottom-0 left-0 flex justify-center lg:justify-start items-center w-full z-30 pointer-events-none"}>
            {/* Below lg the map controls are centred enough that their
                attribution line runs straight through this pill and covers the
                legal links — so sit above it until the two separate again. */}
            <div className={"pointer-events-auto z-50 m-4 mb-14 rounded-lg bg-[#161616]/90 px-2.5 py-1.5 text-xs text-neutral-300 lg:mb-4"}>
                <div className={"flex items-center gap-3"}>
                    &copy; BuildTheEarth Germany e.V.
                </div>
                <div className={"mt-0.5 flex items-center justify-center gap-3 lg:justify-start"}>
                    <a href={"https://bte-germany.de/legal"} className="underline decoration-white/30 underline-offset-2 transition-colors hover:text-white" target={"_blank"} rel={"noreferrer"}>Impressum</a>
                    <a href={"https://bte-germany.de/privacy"} className="underline decoration-white/30 underline-offset-2 transition-colors hover:text-white" target={"_blank"} rel={"noreferrer"}>Datenschutz</a>
                </div>
            </div>
        </div>

    )
}