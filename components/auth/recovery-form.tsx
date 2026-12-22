"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Captcha } from "./captcha";
import { requestPasswordReset, resetPassword } from "@/app/auth/actions";

export function RecoveryForm(props: { siteKey: string } | { tokenHash: string }) {
  const replacing = "tokenHash" in props;
  const [state, action, pending] = useActionState(replacing ? resetPassword : requestPasswordReset, {});
  return <main className="mx-auto min-h-svh max-w-lg space-y-6 px-5 py-12">
    <Brand/>
    <h1 className="text-3xl font-semibold">{replacing ? "Choose a new password" : "Reset your password"}</h1>
    <form action={action} className="space-y-4">
      {replacing ? <>
        <input type="hidden" name="tokenHash" value={props.tokenHash}/>
        <label className="block text-sm">New password<input className="control mt-1 block w-full" required type="password" name="password" minLength={8} maxLength={128} autoComplete="new-password"/></label>
        <label className="block text-sm">Repeat new password<input className="control mt-1 block w-full" required type="password" name="repeatPassword" minLength={8} maxLength={128} autoComplete="new-password"/></label>
      </> : <>
        <label className="block text-sm">Email<input className="control mt-1 block w-full" required type="email" name="email" maxLength={254} autoComplete="email"/></label>
        <Captcha siteKey={props.siteKey} attempt={state}/>
      </>}
      {state.error && <p className="text-sm text-brand" role="alert">{state.error}</p>}
      {state.message && <p className="text-sm" role="status">{state.message}</p>}
      <button className="button button-primary" disabled={pending || Boolean(state.message)}>
        {pending ? "Please wait…" : replacing ? "Update password" : "Send recovery email"}
      </button>
    </form>
    <div className="flex flex-wrap gap-4 text-sm text-brand underline">
      <Link href="/sign-in">Back to sign in</Link>
      {replacing && <Link href="/forgot-password">Request a new link</Link>}
    </div>
  </main>;
}
