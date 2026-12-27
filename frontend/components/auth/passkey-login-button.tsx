"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function PasskeyLoginButton() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const supported = useSyncExternalStore(
    () => () => {},
    () => browserSupportsWebAuthn(),
    () => false
  );

  if (!supported) return null;

  const handlePasskeySignIn = async () => {
    setIsLoading(true);
    try {
      const optRes = await fetch("/api/auth/passkey/login/options", {
        method: "POST",
      });
      const optData = await optRes.json().catch(() => ({}));
      if (!optRes.ok || !optData.options || !optData.challengeId) {
        toast.error("Could not start passkey sign-in", {
          description: typeof optData.error === "string" ? optData.error : "Please try again.",
        });
        return;
      }

      const assertion = await startAuthentication({ optionsJSON: optData.options });
      const verifyRes = await fetch("/api/auth/passkey/login/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId: optData.challengeId,
          response: assertion,
        }),
      });
      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyRes.ok || !verifyData.verified) {
        toast.error("Passkey sign-in failed", {
          description: typeof verifyData.error === "string" ? verifyData.error : "Please try again.",
        });
        return;
      }

      toast.success("Signed in with passkey", { description: "Redirecting to your portal..." });
      router.push(typeof verifyData.redirectTo === "string" ? verifyData.redirectTo : "/dashboard");
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Passkey sign-in was cancelled.";
      toast.error("Passkey sign-in cancelled", { description: msg });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      className="w-full"
      disabled={isLoading}
      onClick={() => void handlePasskeySignIn()}
    >
      {isLoading ? (
        <>
          <Loader2 className="mr-2 size-4 animate-spin" />
          Waiting for passkey...
        </>
      ) : (
        <>
          <KeyRound className="mr-2 size-4 text-primary" />
          Sign in with a passkey
        </>
      )}
    </Button>
  );
}
