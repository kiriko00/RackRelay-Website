import type { ReactNode } from "react";
import { signOut } from "@/app/auth/actions";
import { WorkspaceFrame } from "./workspace-frame";
export function AppShell({children,email}:{children:ReactNode;email:string}) {
  return <WorkspaceFrame email={email} footer={<><p className="truncate text-xs text-muted-foreground" title={email}>{email}</p><form action={signOut}><button className="text-sm font-medium text-brand">Sign out</button></form></>}>{children}</WorkspaceFrame>;
}
