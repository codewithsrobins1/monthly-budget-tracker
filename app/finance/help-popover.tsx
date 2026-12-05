"use client";

import { useId, type ReactNode } from "react";
import { CircleHelp } from "lucide-react";

export const HelpPopover = ({ label, children }: { label: string; children: ReactNode }) => {
  const id = useId();
  return <>
    <button type="button" className="button icon-button help-popover-trigger" aria-label={label} popoverTarget={id}>
      <CircleHelp size={17} aria-hidden="true" />
    </button>
    <span className="help-popover" id={id} popover="auto" role="note">{children}</span>
  </>;
};
