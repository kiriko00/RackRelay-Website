"use client";
import { brand } from "@/lib/brand";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect,useRef,useState,type ReactNode } from "react";
import { Icon,type IconName } from "./icons";
import { Brand } from "./brand";
const navigation:{label:string;href:string;icon:IconName;children?:[string,string][]}[]=[
  {label:"Dashboard",href:"/dashboard",icon:"dashboard"},
  {label:"Inventory",href:"/inventory",icon:"inventory",children:[["All items","/inventory"],["Drafts","/inventory/drafts"],["Sold","/inventory/sold"],["Archived","/inventory/archived"]]},
  {label:"Listings",href:"/listings",icon:"listing",children:[["All listings","/listings"],["Live","/listings/live"],["Missing","/listings/missing"],["Errors","/listings/errors"],["Removal tasks","/listings/removals"]]},
  {label:"Create listing",href:"/create-listing",icon:"plus"},{label:"Marketplaces",href:"/marketplaces",icon:"marketplace"},{label:"Sales",href:"/sales",icon:"sale"},{label:"Settings",href:"/settings",icon:"settings"},
];
export function SidebarNavigation({basePath="",footer,demo=false}:{basePath?:string;footer?:ReactNode;demo?:boolean}) {
  const path=usePathname(),pathname=path===basePath?`${basePath}/dashboard`:path,[open,setOpen]=useState(false),dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(open)dialog.current?.showModal();else dialog.current?.close();},[open]);
  useEffect(()=>{const media=window.matchMedia("(min-width:1024px)"),resize=()=>{if(media.matches)setOpen(false);};media.addEventListener("change",resize);return ()=>media.removeEventListener("change",resize);},[]);
  function content(){return <><Brand href={`${basePath}/dashboard`} subtitle={demo?"Demo workspace":"Cloud workspace"}/><Link onClick={()=>setOpen(false)} href={`${basePath}/create-listing`} className="sidebar-create"><Icon name="plus" className="size-4"/>Create listing</Link><p className="sidebar-label">Workspace</p><nav aria-label="Primary navigation" className="flex-1 space-y-1">{navigation.filter(item=>item.href!=="/create-listing").map(item=>{
    const href=basePath+item.href,active=pathname===href||(item.children&&pathname.startsWith(href+"/"));
    return <div key={href}><Link onClick={()=>setOpen(false)} href={href} aria-current={pathname===href?"page":undefined} className={`nav-item ${active?"nav-active":""}`}><Icon name={item.icon} className="size-[18px]"/>{item.label}</Link>{item.children&&active?<div className="sidebar-subnav">{item.children.map(([label,path])=><Link onClick={()=>setOpen(false)} key={path} href={basePath+path} aria-current={pathname===basePath+path?"page":undefined} className={`block rounded-md px-3 py-2 text-sm ${pathname===basePath+path?"bg-brand-subtle font-medium text-brand":"text-muted-foreground hover:bg-surface-subtle"}`}>{label}</Link>)}</div>:null}</div>;
  })}</nav><div className="sidebar-footer"><Link href={demo?"/":"/local"} prefetch={false} className="block text-sm text-muted-foreground hover:text-brand">{demo ? brand.name+" home" : "Browser workspace"}</Link><Link href="/privacy" className="block text-sm text-muted-foreground hover:text-brand">Privacy & data</Link>{footer}</div></>;}
  return <><aside className="workspace-sidebar">{content()}</aside><header className="workspace-mobile-header"><Brand href={`${basePath}/dashboard`}/><button className="icon-button" aria-label="Open navigation" aria-expanded={open} onClick={()=>setOpen(true)}><Icon name="menu" className="size-5"/></button></header><dialog aria-label="Workspace navigation" ref={dialog} onCancel={()=>setOpen(false)} onClick={e=>{if(e.target===e.currentTarget)setOpen(false);}} className="mobile-navigation"><div className="mobile-navigation-inner"><button className="icon-button absolute right-2 top-2" aria-label="Close navigation" onClick={()=>setOpen(false)}><Icon name="x" className="size-4"/></button>{content()}</div></dialog></>;
}
