"use client";

import {
  Button,
  type ButtonProps,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@kidlearn/ui";
import { useState } from "react";

export interface ConfirmButtonProps
  extends Omit<ButtonProps, "onClick" | "asChild" | "title" | "type"> {
  /** The question, naming the thing that goes: `Remove card 2?`. */
  title: string;
  /** What is lost, and whether it can be undone. */
  description: string;
  confirmLabel: string;
  /** For a dialog that must first find out what it is asking about. */
  isConfirmDisabled?: boolean;
  onOpen?: () => void;
  onConfirm: () => void;
}

/** A button for a remove or delete: it asks in a dialog, and acts only on the confirming press. */
export function ConfirmButton({
  title,
  description,
  confirmLabel,
  isConfirmDisabled = false,
  onOpen,
  onConfirm,
  ...buttonProps
}: ConfirmButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        if (open) onOpen?.();
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" {...buttonProps} />
      </DialogTrigger>
      <DialogContent role="alertdialog" size="sm" closeLabel="Close">
        <DialogHeader>
          <DialogTitle className="break-words">{title}</DialogTitle>
          <DialogDescription aria-live="polite">
            {description}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          {/* First in the DOM, so the dialog opens with focus on the safe answer. */}
          <Button
            type="button"
            variant="ghost"
            onClick={() => setIsOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isConfirmDisabled}
            onClick={() => {
              setIsOpen(false);
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
