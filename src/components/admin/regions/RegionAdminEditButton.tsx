"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PencilIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import RegionAdminEditDialog, { type RegionData } from "./RegionAdminEditDialog";

/** Opens the admin edit dialog from the region detail page. */
export default function RegionAdminEditButton({ region }: { region: RegionData }) {
    const router = useRouter();
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
                <PencilIcon size={13} />
                Bearbeiten (Admin)
            </Button>
            <RegionAdminEditDialog
                region={region}
                open={open}
                onOpenChange={setOpen}
                onSaved={() => router.refresh()}
            />
        </>
    );
}
