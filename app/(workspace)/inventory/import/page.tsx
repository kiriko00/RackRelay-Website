import { requireIdentity } from "@/lib/auth/server";
import { AccountImport } from "@/components/desk/account-import";

export const metadata = { title: "Import from this browser" };
export default async function ImportPage() {
  const { id, email } = await requireIdentity();
  return <AccountImport owner={id} email={email} />;
}
