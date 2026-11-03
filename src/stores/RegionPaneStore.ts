import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import type { LngLatBounds, Map as MaplibreMap } from 'maplibre-gl'
import useUserSettings from './UserSettingsStore'

interface RegionPaneStore {
    open: boolean,
    /** The id of the region whose pane is open (null when closed). */
    region: string | null,
    /** The map view from before a region was clicked on the map; null if opened another way. */
    restoreBox: LngLatBounds | null,
    openRegion: (regionId: string, restoreBox?: LngLatBounds) => void,
    setOpen: (open: boolean) => void,
    setRegion: (regionId: string) => void,
}

const useRegionPane = create<RegionPaneStore>()(devtools((set) => ({
    open: false,
    region: null,
    restoreBox: null,
    openRegion: (regionId, restoreBox) => set((s) => ({
        region: regionId,
        open: true,
        // Hopping between regions keeps the view from before the first click.
        restoreBox: s.open ? s.restoreBox : restoreBox ?? null,
    })),
    setOpen: (open: boolean) => set({ open }),
    setRegion: (regionId: string) => set({ region: regionId }),
})))

/**
 * Closes the pane on purpose (close button, tap on empty map) and, if the user
 * turned it on, flies back to the view from before the region was clicked.
 */
export function closeRegionPane(map: Pick<MaplibreMap, 'fitBounds'> | undefined) {
    const { open, restoreBox } = useRegionPane.getState()
    if (open && restoreBox && map && useUserSettings.getState().restoreViewOnClose) {
        map.fitBounds(restoreBox, { duration: 1000 })
    }
    useRegionPane.setState({ open: false })
}

export default useRegionPane
