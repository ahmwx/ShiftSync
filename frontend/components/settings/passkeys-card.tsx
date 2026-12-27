"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser";
import { KeyRound, Loader2, Pencil, Plus, Trash2, Check, X } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/utils/supabase/client";

interface PasskeyRow {
  readonly id: string;
  readonly device_name: string;
  readonly device_type: string | null;
  readonly backed_up: boolean;
  readonly created_at: string;
  readonly last_used_at: string | null;
}

const SAFE_PASSKEY_COLUMNS =
  "id, device_name, device_type, backed_up, created_at, last_used_at";

export function PasskeysCard() {
  const [supabase] = useState(() => createClient());
  const supported = useSyncExternalStore(
    () => () => {},
    () => browserSupportsWebAuthn(),
    () => false
  );

  const [passkeys, setPasskeys] = useState<PasskeyRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRegistering, setIsRegistering] = useState(false);
  const [deviceName, setDeviceName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("webauthn_credentials")
      .select(SAFE_PASSKEY_COLUMNS)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          toast.error("Could not load passkeys", { description: error.message });
        } else {
          setPasskeys((data ?? []) as PasskeyRow[]);
        }
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supported) {
      toast.error("Passkeys are not supported in this browser.");
      return;
    }

    setIsRegistering(true);
    try {
      const optRes = await fetch("/api/auth/passkey/register/options", {
        method: "POST",
      });
      const optData = await optRes.json().catch(() => ({}));
      if (!optRes.ok || !optData.options || !optData.challengeId) {
        toast.error("Could not start passkey setup", {
          description: typeof optData.error === "string" ? optData.error : "Please try again.",
        });
        return;
      }

      const attestation = await startRegistration({ optionsJSON: optData.options });
      const verifyRes = await fetch("/api/auth/passkey/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId: optData.challengeId,
          deviceName: deviceName.trim() || "Passkey",
          response: attestation,
        }),
      });
      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyRes.ok || !verifyData.credential) {
        toast.error("Passkey registration failed", {
          description: typeof verifyData.error === "string" ? verifyData.error : "Please try again.",
        });
        return;
      }

      setPasskeys((prev) => [verifyData.credential as PasskeyRow, ...prev]);
      setDeviceName("");
      toast.success("Passkey registered", {
        description: "You can now sign in with this passkey from the login page.",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Passkey registration was cancelled.";
      toast.error("Passkey setup cancelled", { description: msg });
    } finally {
      setIsRegistering(false);
    }
  };

  const handleRename = async (id: string) => {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    setBusyId(id);
    try {
      const { error } = await supabase
        .from("webauthn_credentials")
        .update({ device_name: trimmed })
        .eq("id", id);
      if (error) {
        toast.error("Could not rename passkey", { description: error.message });
        return;
      }
      setPasskeys((prev) =>
        prev.map((row) => (row.id === id ? { ...row, device_name: trimmed } : row))
      );
      setEditingId(null);
      toast.success("Passkey renamed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const { error } = await supabase.from("webauthn_credentials").delete().eq("id", id);
      if (error) {
        toast.error("Could not remove passkey", { description: error.message });
        return;
      }
      setPasskeys((prev) => prev.filter((row) => row.id !== id));
      toast.success("Passkey removed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <KeyRound className="size-4 text-primary" />
          Passkeys (WebAuthn)
        </CardTitle>
        <CardDescription>
          Add phishing-resistant hardware or biometric passkeys for administrator sign-in. Your
          password remains active as a recovery method.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <form
          onSubmit={handleRegister}
          className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-end"
        >
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="passkey-device-name">Passkey Label</Label>
            <Input
              id="passkey-device-name"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder="e.g. Work Laptop, Security Key"
              maxLength={80}
              disabled={!supported || isRegistering}
            />
          </div>
          <Button
            type="submit"
            disabled={!supported || isRegistering}
            className="shrink-0"
          >
            {isRegistering ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Waiting for device...
              </>
            ) : (
              <>
                <Plus className="mr-2 size-4" />
                Add Passkey
              </>
            )}
          </Button>
        </form>

        {!supported && (
          <p className="text-xs text-muted-foreground">
            This browser does not appear to support WebAuthn passkeys.
          </p>
        )}

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Registered Passkeys ({passkeys.length})
          </p>

          {isLoading ? (
            <div className="flex items-center justify-center rounded-xl border border-dashed border-border py-6 text-xs text-muted-foreground">
              <Loader2 className="mr-2 size-4 animate-spin" />
              Loading passkeys...
            </div>
          ) : passkeys.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
              No passkeys registered yet.
            </div>
          ) : (
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
              {passkeys.map((row) => {
                const isEditing = editingId === row.id;
                const isBusy = busyId === row.id;
                const addedDate = new Date(row.created_at).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                });
                const lastUsed = row.last_used_at
                  ? new Date(row.last_used_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : "Never";

                return (
                  <div
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-3 bg-card px-4 py-3 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      {isEditing ? (
                        <div className="flex items-center gap-2 max-w-xs">
                          <Input
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            maxLength={80}
                            className="h-8 text-xs"
                            autoFocus
                          />
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-8"
                            disabled={isBusy}
                            onClick={() => void handleRename(row.id)}
                          >
                            <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-8"
                            onClick={() => setEditingId(null)}
                          >
                            <X className="size-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">{row.device_name}</span>
                          {row.backed_up && (
                            <Badge variant="secondary" className="text-[10px]">
                              Synced
                            </Badge>
                          )}
                        </div>
                      )}
                      <p className="text-muted-foreground">
                        Added {addedDate} · Last used {lastUsed}
                      </p>
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => {
                            setEditingId(row.id);
                            setEditDraft(row.device_name);
                          }}
                        >
                          <Pencil className="mr-1.5 size-3.5" />
                          Rename
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleDelete(row.id)}
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          {isBusy ? (
                            <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="mr-1.5 size-3.5" />
                          )}
                          Remove
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
