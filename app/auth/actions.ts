"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  captchaSiteKey,
  portfolioOnly,
  recoveryEnabled,
  registrationEnabled,
  siteOrigin,
} from "@/lib/release";
import { safeNext } from "@/lib/auth/redirect";

export type AuthState = { error?: string; message?: string };

function emailAddress(form: FormData) {
  const email = String(form.get("email") ?? "").trim();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? email
    : null;
}

function captchaToken(form: FormData) {
  const token = form.get("captchaToken");
  return typeof token === "string" && token.length <= 2048 ? token : undefined;
}

export async function signIn(
  _previous: AuthState,
  form: FormData,
): Promise<AuthState> {
  if (portfolioOnly()) return { error: "Sign-in is currently unavailable." };
  const email = emailAddress(form),
    password = String(form.get("password") ?? ""),
    captcha = captchaToken(form);
  if (!email || !password || password.length > 128)
    return { error: "Enter a valid email address and password." };
  if (captchaSiteKey() && !captcha)
    return { error: "Complete the verification and try again." };
  const supabase = await createClient();
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken: captcha },
    });
    if (error)
      return {
        error:
          "Check your email and password. If you just signed up, enter your confirmation code first.",
      };
  } catch {
    return { error: "Sign in is temporarily unavailable. Please try again." };
  }
  redirect(safeNext(form.get("next")));
}

function emailCode(form: FormData) {
  const email = emailAddress(form);
  const token = String(form.get("code") ?? "").trim();
  return email && /^[0-9]{8}$/.test(token) ? { email, token } : null;
}

export async function confirmSignup(
  _previous: AuthState,
  form: FormData,
): Promise<AuthState> {
  if (!registrationEnabled())
    return { error: "Account creation is currently unavailable." };
  if (form.get("intent") === "resend") return signUp(_previous, form);
  const code = emailCode(form);
  if (!code)
    return {
      error: "Enter your email address and the eight-digit confirmation code.",
    };
  const supabase = await createClient();
  try {
    const { data, error } = await supabase.auth.verifyOtp({
      type: "signup",
      ...code,
    });
    if (error || !data.user || !data.session)
      return {
        error:
          "This code is incorrect or expired. Use the newest confirmation email.",
      };
  } catch {
    return {
      error: "Could not confirm your email right now. Please try again.",
    };
  }
  redirect("/onboarding");
}

export async function signUp(
  _previous: AuthState,
  form: FormData,
): Promise<AuthState> {
  const origin = siteOrigin();
  if (!registrationEnabled() || !origin)
    return { error: "Account creation is currently unavailable." };
  const email = emailAddress(form),
    password = String(form.get("password") ?? ""),
    captcha = captchaToken(form);
  if (form.get("intent") === "resend") {
    if (!email || !captcha)
      return { error: "Enter your email and complete verification." };
    const supabase = await createClient();
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: {
          captchaToken: captcha,
          emailRedirectTo: new URL(
            "/auth/callback?next=/onboarding",
            origin,
          ).toString(),
        },
      });
      if (error?.status === 429)
        return {
          error: "Please wait a few minutes before requesting another email.",
        };
      if (
        error &&
        error.code !== "user_not_found" &&
        error.code !== "email_exists"
      )
        return {
          error: "Unable to send another email right now. Try again later.",
        };
    } catch {
      return {
        error: "Unable to send another email right now. Try again later.",
      };
    }
    return {
      message:
        "If your account needs confirmation, check your inbox for a new code.",
    };
  }
  if (!email || password.length < 8 || password.length > 128)
    return { error: "Enter a valid email and a password of 8–128 characters." };
  if (!captcha) return { error: "Complete the verification and try again." };
  const supabase = await createClient();
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        captchaToken: captcha,
        emailRedirectTo: new URL(
          "/auth/callback?next=/onboarding",
          origin,
        ).toString(),
      },
    });
    if (error?.status === 429)
      return {
        error: "Too many requests. Wait a few minutes before trying again.",
      };
    if (error)
      return {
        error:
          "Unable to create an account. Check verification and password requirements, or sign in if you already have an account.",
      };
    // Production signup requires email confirmation in Supabase.
    if (data.session) {
      await supabase.auth.signOut({ scope: "local" });
      return { error: "Account confirmation is temporarily unavailable." };
    }
  } catch {
    return { error: "Sign up is temporarily unavailable. Please try again." };
  }
  return {
    message:
      "Check your inbox for a confirmation code. If you already have an account, sign in.",
  };
}

export async function requestPasswordReset(
  _previous: AuthState,
  form: FormData,
): Promise<AuthState> {
  const origin = siteOrigin();
  if (!recoveryEnabled() || !origin)
    return { error: "Password recovery is currently unavailable." };
  const email = emailAddress(form),
    captcha = captchaToken(form);
  if (!email || !captcha)
    return { error: "Enter a valid email and complete the verification." };
  const supabase = await createClient();
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      captchaToken: captcha,
      redirectTo: new URL("/reset-password", origin).toString(),
    });
    if (error?.code === "captcha_failed")
      return { error: "Complete the verification and try again." };
    if (error && error.code !== "user_not_found")
      return {
        error:
          "Recovery email is temporarily unavailable. Please try again later.",
      };
  } catch {
    return {
      error: "Password recovery is temporarily unavailable. Please try again.",
    };
  }
  return {
    message:
      "If an account exists, check your inbox for an eight-digit reset code.",
  };
}

export async function resetPassword(
  _previous: AuthState,
  form: FormData,
): Promise<AuthState> {
  if (!recoveryEnabled())
    return { error: "Password recovery is currently unavailable." };
  const password = String(form.get("password") ?? ""),
    tokenHash = form.get("tokenHash");
  if (
    password.length < 8 ||
    password.length > 128 ||
    password !== form.get("repeatPassword")
  )
    return { error: "Enter matching passwords of 8–128 characters." };
  // Accept the previous email template during the changeover as well.
  const proof =
    typeof tokenHash === "string" && /^[A-Za-z0-9_-]{16,256}$/.test(tokenHash)
      ? { token_hash: tokenHash }
      : emailCode(form);
  if (!proof)
    return {
      error:
        "Enter your email and the eight-digit code or request a new recovery email.",
    };
  // Handle the recovery token in an isolated client. Redeeming it never
  // changes the browser's existing auth cookies, even if password update fails.
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
  try {
    const { data, error } = await supabase.auth.verifyOtp({
      type: "recovery",
      ...proof,
    });
    if (error || !data.session || !data.user)
      return {
        error:
          "This code or link is invalid or expired. Request a new recovery email.",
      };
    const updated = await supabase.auth.updateUser({ password });
    await supabase.auth.signOut({ scope: updated.error ? "local" : "global" });
    if (updated.error)
      return {
        error:
          "Could not update your password. Request a new code and choose a different password.",
      };
  } catch {
    return {
      error: "Could not reset your password. Request a new recovery email.",
    };
  }
  redirect("/sign-in?password=updated");
}

export async function signOut() {
  if (portfolioOnly()) redirect("/sign-in");
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) redirect("/settings?signout=failed");
  redirect("/sign-in");
}
