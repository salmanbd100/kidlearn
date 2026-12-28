"use client";

import { PARENT_NAMESPACE } from "@kidlearn/i18n";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from "@kidlearn/ui";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  confirmAccountDeletion,
  requestAccountDeletion,
} from "@/features/parent/parent-api";
import { generalErrorKey } from "@/features/parent/parent-errors";
import { SITE_ROUTES } from "@/features/site/site-routes";

export interface DeleteAccountSectionProps {
  email: string;
  /** The confirmation got no answer, so the account may or may not still exist. */
  onOutcomeUnknown: () => void;
}

/** FR-AUTH-05: the button asks the server for a 15-minute token; the dialog spends it. */
export function DeleteAccountSection({
  email,
  onOutcomeUnknown,
}: DeleteAccountSectionProps) {
  const { t } = useTranslation(PARENT_NAMESPACE);
  const router = useRouter();
  const inputId = useId();
  const [token, setToken] = useState<string | null>(null);
  const [typedEmail, setTypedEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<
    "idle" | "requesting" | "deleting" | "deleted"
  >("idle");

  const isConfirmed =
    typedEmail.trim().toLowerCase() === email.trim().toLowerCase();

  const handleRequest = async () => {
    setStatus("requesting");
    setError(null);
    const result = await requestAccountDeletion();
    setStatus("idle");

    if (result.ok) {
      setToken(result.data.confirmationToken);
      return;
    }
    setError(t(generalErrorKey(result.error)));
  };

  const handleConfirm = async () => {
    if (token === null || !isConfirmed || status === "deleting") return;

    setStatus("deleting");
    setError(null);
    const result = await confirmAccountDeletion(token);

    if (result.ok) {
      setStatus("deleted");
      return;
    }

    setStatus("idle");
    setError(
      t(
        result.error.code === "FORBIDDEN"
          ? "settings.delete.expired"
          : generalErrorKey(result.error),
      ),
    );
    if (result.error.code === "NETWORK_ERROR") onOutcomeUnknown();
  };

  const handleOpenChange = (isOpen: boolean) => {
    if (isOpen || status === "deleting") return;
    if (status === "deleted") {
      router.replace(SITE_ROUTES.home);
      return;
    }
    setToken(null);
    setTypedEmail("");
    setError(null);
  };

  const errorMessage =
    error !== null ? (
      <p role="alert" className="text-destructive text-sm">
        {error}
      </p>
    ) : null;

  return (
    <section className="flex flex-col gap-3 rounded-(--radius) border border-border bg-card p-4">
      <h2 className="font-semibold text-base text-card-foreground">
        {t("settings.delete.title")}
      </h2>
      <p className="text-muted-foreground text-sm">
        {t("settings.delete.intro")}
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-muted-foreground text-sm">
        <li>{t("settings.delete.itemChildren")}</li>
        <li>{t("settings.delete.itemProgress")}</li>
        <li>{t("settings.delete.itemAccount")}</li>
      </ul>

      {token === null ? errorMessage : null}

      <Button
        type="button"
        variant="destructive"
        className="self-start"
        isLoading={status === "requesting"}
        loadingLabel={t("settings.delete.starting")}
        onClick={() => {
          void handleRequest();
        }}
      >
        {t("settings.delete.start")}
      </Button>

      <Dialog open={token !== null} onOpenChange={handleOpenChange}>
        <DialogContent size="sm" closeLabel={t("delete.close")}>
          {status === "deleted" ? (
            <>
              <DialogHeader>
                <DialogTitle>{t("settings.delete.doneTitle")}</DialogTitle>
                <DialogDescription>
                  {t("settings.delete.doneBody")}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  type="button"
                  autoFocus
                  onClick={() => router.replace(SITE_ROUTES.home)}
                >
                  {t("settings.delete.doneAction")}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>{t("settings.delete.confirmTitle")}</DialogTitle>
                <DialogDescription>
                  {t("settings.delete.warning")}
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-2">
                <Label htmlFor={inputId} className="wrap-anywhere">
                  {t("settings.delete.prompt", { email })}
                </Label>
                <Input
                  id={inputId}
                  type="email"
                  value={typedEmail}
                  autoComplete="off"
                  onChange={(event) => setTypedEmail(event.target.value)}
                />
              </div>

              {errorMessage}

              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={status === "deleting"}
                  onClick={() => handleOpenChange(false)}
                >
                  {t("settings.delete.cancel")}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={!isConfirmed}
                  isLoading={status === "deleting"}
                  loadingLabel={t("delete.deleting")}
                  onClick={() => {
                    void handleConfirm();
                  }}
                >
                  {t("settings.delete.confirm")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
