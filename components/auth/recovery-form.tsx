"use client";

import { CodeInput } from "./code-input";
import { useActionState, useState } from "react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Captcha } from "./captcha";
import { requestPasswordReset, resetPassword } from "@/app/auth/actions";

export function RecoveryForm(
  props: { siteKey: string } | { tokenHash: string | null },
) {
  const [email, setEmail] = useState("");
  const [request, send, sending] = useActionState(requestPasswordReset, {});
  const [update, save, saving] = useActionState(resetPassword, {});
  const replacing = "tokenHash" in props || Boolean(request.message);
  const tokenHash = "tokenHash" in props ? props.tokenHash : undefined;
  const state = replacing ? update : request;
  const pending = sending || saving;
  return (
    <main className="mx-auto min-h-svh max-w-lg space-y-6 px-5 py-12">
      <Brand />
      <h1 className="text-3xl font-semibold">
        {replacing ? "Choose a new password" : "Reset your password"}
      </h1>
      {request.message && (
        <p role="status" className="text-sm">
          {request.message}
        </p>
      )}
      <form action={replacing ? save : send} className="space-y-4">
        {!tokenHash && (
          <label className="block text-sm">
            Email
            <input
              className="control mt-1 block w-full"
              required
              type="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              autoComplete="email"
            />
          </label>
        )}
        {replacing ? (
          <>
            {tokenHash ? (
              <input type="hidden" name="tokenHash" value={tokenHash} />
            ) : (
              <CodeInput label="Reset code" />
            )}
            <label className="block text-sm">
              New password
              <input
                className="control mt-1 block w-full"
                required
                type="password"
                name="password"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
              />
            </label>
            <label className="block text-sm">
              Repeat new password
              <input
                className="control mt-1 block w-full"
                required
                type="password"
                name="repeatPassword"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
              />
            </label>
          </>
        ) : (
          "siteKey" in props && (
            <Captcha siteKey={props.siteKey} attempt={state} />
          )
        )}
        {state.error && (
          <p className="text-sm text-brand" role="alert">
            {state.error}
          </p>
        )}
        {state.message && (
          <p className="text-sm" role="status">
            {state.message}
          </p>
        )}
        <button
          className="button button-primary"
          disabled={pending || Boolean(state.message)}
        >
          {pending
            ? "Please wait…"
            : replacing
              ? "Update password"
              : "Send recovery email"}
        </button>
      </form>
      <div className="flex flex-wrap gap-4 text-sm text-brand underline">
        <Link href="/sign-in">Back to sign in</Link>
        {replacing ? (
          <a href="/forgot-password">Request a new code</a>
        ) : (
          <Link href="/reset-password">I already have a code</Link>
        )}
      </div>
    </main>
  );
}
