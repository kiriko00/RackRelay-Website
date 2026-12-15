import { WorkspaceAccess } from "@/components/auth/workspace-access";
import { RecoveryForm } from "@/components/auth/recovery-form";
import { captchaSiteKey, recoveryEnabled } from "@/lib/release";

export const metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  if (!recoveryEnabled()) return <WorkspaceAccess/>;
  return <RecoveryForm siteKey={captchaSiteKey()!}/>;
}
