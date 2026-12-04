import { useState } from "react";
import { copy } from "../../../lib/copy.ts";
import { Button, ConfirmDialog } from "../../ui/index.ts";

export function RequestAccess() {
    const [open, setOpen] = useState(false);
    const text = copy.auth.requestAccess;

    return (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
            <span className="text-[14px] text-muted">{text.prompt}</span>
            <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
                {text.trigger}
            </Button>
            <ConfirmDialog
                open={open}
                title={text.title}
                cancelLabel={copy.common.close}
                onClose={() => setOpen(false)}
            >
                <p className="m-0 text-[15px] leading-relaxed text-ink-soft">
                    {text.body}{" "}
                    <a
                        href={`mailto:${text.email}`}
                        className="font-semibold break-all text-accent underline decoration-[1.5px] underline-offset-4 hover:text-ink"
                    >
                        {text.email}
                    </a>
                </p>
            </ConfirmDialog>
        </div>
    );
}
