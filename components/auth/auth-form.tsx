"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "@/app/auth/actions";
import { primaryButton } from "@/components/listing/form-fields";
import { Brand } from "@/components/brand";

export function AuthForm({ mode, next = "/", confirmationError = false }: { mode: "sign-in" | "sign-up"; next?: string; confirmationError?: boolean }) {
  const registering = mode === "sign-up";
  const [state, action, pending] = useActionState<AuthState, FormData>(registering ? signUp : signIn, {});
  return <main className="grid min-h-screen bg-surface lg:grid-cols-2"><div className="flex flex-col px-5 py-8 sm:px-12 lg:px-20"><Brand/><div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12"><section>
      <h1 className="text-2xl font-semibold">{registering ? "Create your account" : "Sign in"}</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{registering?"One home for your inventory, listings, and next steps.":"Welcome back to your inventory workspace."}</p>
      {confirmationError ? <p role="alert" className="mt-4 text-sm text-red-700">That confirmation link is invalid or expired. Sign in if your email is already confirmed, or request a new confirmation link from the application operator.</p> : null}
      <form action={action} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={next} />
        <div><label htmlFor="email" className="block text-sm font-medium">Email</label><input id="email" name="email" type="email" required maxLength={254} autoComplete="email" className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" /></div>
        <div><label htmlFor="password" className="block text-sm font-medium">Password</label><input id="password" name="password" type="password" required minLength={registering ? 8 : undefined} maxLength={128} autoComplete={registering ? "new-password" : "current-password"} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" />{registering ? <p className="mt-1 text-xs text-muted-foreground">At least 8 characters. Your project may enforce stronger requirements.</p> : null}</div>
        {state.error ? <p role="alert" className="text-sm leading-6 text-red-700">{state.error}</p> : null}
        {state.message ? <p role="status" className="text-sm leading-6 text-emerald-700">{state.message}</p> : null}
        <button className={`${primaryButton} w-full`} disabled={pending || Boolean(state.message)}>{pending ? "Please wait…" : registering ? "Create account" : "Sign in"}</button>
      </form>
      <p className="mt-5 text-sm text-muted-foreground">{registering ? "Already have an account?" : "New to Crosslisting?"} <Link className="font-medium text-brand underline underline-offset-2" href={registering ? "/sign-in" : "/sign-up"}>{registering ? "Sign in" : "Create account"}</Link></p>
    </section><p className="mt-7 text-xs leading-6 text-muted-foreground">Your real workspace is private. Manual listing preparation works without API approval. Automated integrations require authorized access and configuration.</p><div className="mt-4 flex gap-5 text-sm text-brand"><Link href="/demo">Explore demo first</Link><Link href="/privacy">Privacy & data</Link></div></div></div><aside className="hidden flex-col justify-center border-l border-border bg-brand-subtle p-12 lg:flex xl:p-20"><p className="text-sm font-medium text-brand">Less tab switching. More clarity.</p><h2 className="mt-5 max-w-md text-3xl font-semibold leading-tight tracking-tight">Build the listing once.<br/>Keep every destination in view.</h2><p className="mt-6 max-w-md text-base leading-7 text-muted-foreground">Keep your photos, product information, marketplace overrides, and sales connected to the same physical item.</p><ol className="mt-10 space-y-5 text-sm">{["Create a master inventory item","Prepare each marketplace independently","Record sales and resolve remaining listings"].map(text=><li key={text} className="border-b border-brand/15 pb-4">{text}</li>)}</ol></aside></main>;
}
