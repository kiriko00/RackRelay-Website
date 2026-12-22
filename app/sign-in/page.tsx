import { WorkspaceAccess } from "@/components/auth/workspace-access";
import { captchaSiteKey, portfolioOnly, recoveryEnabled, registrationEnabled } from "@/lib/release";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { getIdentity } from "@/lib/auth/server";
import { safeNext } from "@/lib/auth/redirect";

export const metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; password?: string }> }) {
  if (portfolioOnly()) return <WorkspaceAccess portfolio/>;
  const params = await searchParams;
  if (await getIdentity()) redirect(safeNext(params.next));
  return <AuthForm mode="sign-in" canRegister={registrationEnabled()} canRecover={recoveryEnabled()} siteKey={captchaSiteKey()} updated={params.password === "updated"} next={safeNext(params.next)} confirmationError={params.error === "confirmation"} />;
}
