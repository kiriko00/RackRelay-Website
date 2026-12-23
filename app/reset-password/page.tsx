import { notFound } from "next/navigation";
import { RecoveryForm } from "@/components/auth/recovery-form";
import { recoveryEnabled } from "@/lib/release";

export const metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string }>;
}) {
  if (!recoveryEnabled()) notFound();
  const { token_hash } = await searchParams;
  if (token_hash === undefined) return <RecoveryForm tokenHash={null} />;
  if (
    typeof token_hash !== "string" ||
    !/^[A-Za-z0-9_-]{16,256}$/.test(token_hash)
  )
    notFound();
  return <RecoveryForm tokenHash={token_hash} />;
}
