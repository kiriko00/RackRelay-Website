"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

export function WorkspaceHeader({basePath,email,demo}:{basePath:string;email:string;demo:boolean}) {
  const pathname=usePathname().slice(basePath.length),section=pathname.split("/")[1]||"dashboard";
  const label=section==="create-listing"?"Listing editor":section[0].toUpperCase()+section.slice(1);
  return <header className="workspace-header"><p className="workspace-breadcrumb">Workspace <span aria-hidden="true">/</span> <span>{label}</span></p><form action={`${basePath}/inventory`} className="workspace-search"><label className="sr-only" htmlFor="workspace-search">Search inventory</label><Icon name="search" className="size-4"/><input id="workspace-search" type="search" name="q" placeholder="Search inventory"/></form><Link href={`${basePath}/settings`} className="account-control" aria-label="Account settings">{demo?"DM":email.slice(0,2).toUpperCase()}</Link></header>;
}
