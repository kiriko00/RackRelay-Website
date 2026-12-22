import { WorkspaceAccess } from "@/components/auth/workspace-access";
import { captchaSiteKey, portfolioOnly, registrationEnabled } from "@/lib/release";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { getIdentity } from "@/lib/auth/server";

export const metadata = { title: "Workspace access" };

export default async function SignUpPage() {
  if (portfolioOnly()) return <WorkspaceAccess portfolio/>;
  if (!registrationEnabled()) return <WorkspaceAccess/>;
  if (await getIdentity()) redirect("/dashboard");
  return <AuthForm mode="sign-up" siteKey={captchaSiteKey()} />;
}
