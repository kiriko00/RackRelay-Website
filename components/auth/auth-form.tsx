"use client";

import { brand } from "@/lib/brand";
import Link from "next/link";
import Image from "next/image";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "@/app/auth/actions";
import { primaryButton } from "@/components/listing/form-fields";
import { Captcha } from "./captcha";
import { Brand } from "@/components/brand";

export function AuthForm({ mode, next = "/", confirmationError = false, siteKey, canRecover = false, canRegister = false, updated = false }: { mode: "sign-in" | "sign-up"; next?: string; confirmationError?: boolean; siteKey?: string; canRecover?: boolean; canRegister?: boolean; updated?: boolean }) {
  const registering = mode === "sign-up";
  const [state, action, pending] = useActionState<AuthState, FormData>(registering ? signUp : signIn, {});
  return <main className="auth-page grid min-h-screen bg-surface lg:grid-cols-2"><a href="#account-form" className="skip-link">Skip to account form</a><div className="flex flex-col px-5 py-8 sm:px-12 lg:px-20"><Brand/><div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12"><section id="account-form">
      <h1 className="text-2xl font-semibold">{registering ? "Create your account" : "Sign in"}</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{registering?"One home for your inventory, listings, and next steps.":"Welcome back to your inventory workspace."}</p>
      {confirmationError ? <p role="alert" className="mt-4 text-sm text-red-700">That confirmation link is invalid or expired. Sign in if your email is already confirmed, or request a new confirmation link from the application operator.</p> : null}
      {updated && <p role="status" className="mt-4 text-sm">Password updated. Sign in with your new password.</p>}
      <form action={action} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={next} />
        <div><label htmlFor="email" className="block text-sm font-medium">Email</label><input id="email" name="email" type="email" required maxLength={254} autoComplete="email" className="control mt-2 w-full" /></div>
        <div><label htmlFor="password" className="block text-sm font-medium">Password</label><input id="password" name="password" type="password" required minLength={registering ? 8 : undefined} maxLength={128} autoComplete={registering ? "new-password" : "current-password"} className="control mt-2 w-full" />{registering ? <p className="mt-1 text-xs text-muted-foreground">At least 8 characters. Your project may enforce stronger requirements.</p> : null}</div>
        {siteKey && <Captcha siteKey={siteKey} attempt={state}/> }
        {state.error ? <p role="alert" className="text-sm leading-6 text-red-700">{state.error}</p> : null}
        {state.message ? <p role="status" className="text-sm leading-6 text-emerald-700">{state.message}</p> : null}
        <button className={`${primaryButton} w-full`} disabled={pending || Boolean(state.message)}>{pending ? "Please wait…" : registering ? "Create account" : "Sign in"}</button>
      </form>
      {canRecover && !registering && <Link href="/forgot-password" className="mt-4 inline-block text-sm text-brand underline">Forgot password?</Link>}
      {(registering || canRegister) && <p className="mt-5 text-sm text-muted-foreground">{registering ? "Already have an account?" : `New to ${brand.name}?`} <Link className="font-medium text-brand underline underline-offset-2" href={registering ? "/sign-in" : "/sign-up"}>{registering ? "Sign in" : "Create account"}</Link></p>}
    </section><p className="mt-7 text-xs leading-6 text-muted-foreground">Your real workspace is private. Manual listing preparation works without API approval. Automated integrations require authorized access and configuration.</p><div className="mt-4 flex gap-5 text-sm text-brand"><Link href="/demo">Explore demo first</Link><Link href="/privacy">Privacy & data</Link></div></div></div><aside className="auth-editorial"><div className="auth-photograph"><Image src="/demo/denim-jacket.jpg" alt="Denim jacket from the fictional demo inventory" fill unoptimized loading="eager" sizes="50vw"/></div><div className="auth-editorial-copy"><p>{brand.name} / The inventory desk</p><h2>A place for every item.<br/>A record of every listing.</h2><p>Keep your product details, photos and marketplace overrides together. Your real inventory stays in your private workspace.</p></div></aside></main>;
}
