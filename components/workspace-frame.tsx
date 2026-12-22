import type { ReactNode } from "react";
import { SidebarNavigation } from "./sidebar-navigation";
import { WorkspaceHeader } from "./workspace-header";
export function WorkspaceFrame({children,email,basePath="",demo=false,footer}:{children:ReactNode;email:string;basePath?:string;demo?:boolean;footer?:ReactNode}) {
  return <div className="workspace"><a href="#main-content" className="skip-link">Skip to content</a><SidebarNavigation basePath={basePath} demo={demo} footer={footer}/><div className="workspace-body"><WorkspaceHeader basePath={basePath} email={email} demo={demo}/><main id="main-content" className="workspace-main">{children}</main></div></div>;
}
