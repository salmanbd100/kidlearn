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
  onConfirm: () => void;
}

/** A button for a remove, delete or archive: it asks in a dialog, and acts only on the confirming press. */
export function ConfirmButton({
  title,
  description,
  confirmLabel,
  onConfirm,
  ...buttonProps
}: ConfirmButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button type="button" {...buttonProps} />
      </DialogTrigger>
      <DialogContent role="alertdialog" size="sm" closeLabel="Close">
        <DialogHeader>
          <DialogTitle className="break-words">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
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
