"use client";

import { brand } from "@/lib/brand";
import Link from "next/link";
import Image from "next/image";
import { useActionState, useState } from "react";
import { CodeInput } from "./code-input";
import {
  confirmSignup,
  signIn,
  signUp,
  type AuthState,
} from "@/app/auth/actions";
import { primaryButton } from "@/components/listing/form-fields";
import { Captcha } from "./captcha";
import { Brand } from "@/components/brand";

export function AuthForm({
  mode,
  next = "/",
  confirmationError = false,
  enterCode = false,
  siteKey,
  canRecover = false,
  canRegister = false,
  updated = false,
}: {
  mode: "sign-in" | "sign-up";
  next?: string;
  confirmationError?: boolean;
  enterCode?: boolean;
  siteKey?: string;
  canRecover?: boolean;
  canRegister?: boolean;
  updated?: boolean;
}) {
  const registering = mode === "sign-up";
  const [email, setEmail] = useState("");
  const [request, action, pending] = useActionState<AuthState, FormData>(
    registering ? signUp : signIn,
    {},
  );
  const [proof, verify, verifying] = useActionState<AuthState, FormData>(
    confirmSignup,
    {},
  );
  const confirming = registering && (enterCode || Boolean(request.message));
  const state = confirming ? proof : request;
  return (
    <main className="auth-page grid min-h-screen bg-surface lg:grid-cols-2">
      <a href="#account-form" className="skip-link">
        Skip to account form
      </a>
      <div className="flex flex-col px-5 py-8 sm:px-12 lg:px-20">
        <Brand />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <section id="account-form">
            <h1 className="text-2xl font-semibold">
              {confirming
                ? "Confirm your email"
                : registering
                  ? "Create your account"
                  : "Sign in"}
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {confirming
                ? "Enter the eight-digit code from your latest Rackrelay confirmation email."
                : registering
                  ? "Confirm your email to save your inventory and photos across devices."
                  : "Welcome back to your inventory workspace."}
            </p>
            {confirmationError ? (
              <p role="alert" className="mt-4 text-sm text-red-700">
                That confirmation link is invalid or expired. If you already
                confirmed your email, sign in. Otherwise, open Create account to
                request a new code.
              </p>
            ) : null}
            {updated && (
              <p role="status" className="mt-4 text-sm">
                Password updated. Sign in with your new password.
              </p>
            )}
            <form
              action={confirming ? verify : action}
              className="mt-6 space-y-4"
            >
              <input type="hidden" name="next" value={next} />
              <div>
                <label htmlFor="email" className="block text-sm font-medium">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  className="control mt-2 w-full"
                />
              </div>
              {confirming ? (
                <CodeInput label="Confirmation code" />
              ) : (
                <div>
                  <label
                    htmlFor="password"
                    className="block text-sm font-medium"
                  >
                    Password
                  </label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    required
                    minLength={registering ? 8 : undefined}
                    maxLength={128}
                    autoComplete={
                      registering ? "new-password" : "current-password"
                    }
                    className="control mt-2 w-full"
                  />
                  {registering ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Use at least 8 characters.
                    </p>
                  ) : null}
                </div>
              )}
              {siteKey && <Captcha siteKey={siteKey} attempt={state} />}
              {state.error ? (
                <p role="alert" className="text-sm leading-6 text-red-700">
                  {state.error}
                </p>
              ) : null}
              {state.message ? (
                <p role="status" className="text-sm leading-6 text-emerald-700">
                  {state.message}
                </p>
              ) : null}
              <button
                className={`${primaryButton} w-full`}
                disabled={pending || verifying}
              >
                {pending || verifying
                  ? "Please wait…"
                  : confirming
                    ? "Confirm email"
                    : registering
                      ? "Create account"
                      : "Sign in"}
              </button>
              {registering && (
                <button
                  type="submit"
                  name="intent"
                  value="resend"
                  formNoValidate
                  disabled={pending || verifying}
                  className="min-h-11 w-full text-sm text-brand underline underline-offset-2 disabled:opacity-60"
                >
                  Resend confirmation email
                </button>
              )}
              {confirming &&
                !state.message &&
                !state.error &&
                request.message && (
                  <p role="status" className="text-sm text-brand">
                    {request.message}
                  </p>
                )}
            </form>
            {registering && !confirming && (
              <Link
                className="block py-3 text-sm text-brand underline"
                href="/sign-up?verify=1"
              >
                I already have a code
              </Link>
            )}
            {canRecover && !registering && (
              <Link
                href="/forgot-password"
                className="mt-4 inline-block text-sm text-brand underline"
              >
                Forgot password?
              </Link>
            )}
            {(registering || canRegister) && (
              <p className="mt-5 text-sm text-muted-foreground">
                {registering
                  ? "Already have an account?"
                  : `New to ${brand.name}?`}{" "}
                <Link
                  className="font-medium text-brand underline underline-offset-2"
                  href={registering ? "/sign-in" : "/sign-up"}
                >
                  {registering ? "Sign in" : "Create account"}
                </Link>
              </p>
            )}
          </section>
          <p className="mt-7 text-xs leading-6 text-muted-foreground">
            Account inventory is private. To bring over items saved in this
            browser, sign in and import your drafts from Inventory.
          </p>
          <div className="mt-4 flex flex-wrap gap-5 text-sm text-brand">
            <Link href="/local">Use this browser instead</Link>
            <Link href="/privacy">Privacy & data</Link>
            <Link href="/terms">Terms</Link>
          </div>
        </div>
      </div>
      <aside className="auth-editorial">
        <div className="auth-photograph">
          <Image
            src="/demo/denim-jacket.jpg"
            alt="Denim jacket on a hanger"
            fill
            unoptimized
            loading="eager"
            sizes="50vw"
          />
        </div>
        <div className="auth-editorial-copy">
          <p>{brand.name} / The inventory desk</p>
          <h2>
            A place for every item.
            <br />A record of every listing.
          </h2>
          <p>
            Keep your product details, photos and marketplace overrides
            together. Access your inventory on any device.
          </p>
        </div>
      </aside>
    </main>
  );
}
