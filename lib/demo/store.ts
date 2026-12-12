"use client";
import { useSyncExternalStore } from "react";
import { DEMO_KEY,seedDemo,restoreDemo,reduceDemo,type DemoAction,type DemoState } from "./model";
const initial=seedDemo();let snapshot:DemoState|undefined;const listeners=new Set<()=>void>();
function getSnapshot(){
  if(!snapshot){try{snapshot=restoreDemo(localStorage.getItem(DEMO_KEY));}catch{snapshot=seedDemo();}}
  return snapshot!;
}
function subscribe(listener:()=>void){listeners.add(listener);const sync=()=>{snapshot=undefined;listener();};window.addEventListener("storage",sync);return ()=>{listeners.delete(listener);window.removeEventListener("storage",sync);};}
function commit(next:DemoState){const serialized=JSON.stringify(next);if(serialized.length>4_000_000)throw new Error("This demo exceeds its 4 MB browser-storage budget. Use smaller sample photos or reset the demo. Your form is preserved.");try{localStorage.setItem(DEMO_KEY,serialized);}catch{throw new Error("Demo storage is full or unavailable. Enable browser storage or reset the demo; real inventory is unaffected.");}snapshot=next;for(const listener of listeners)listener();}
export function resetDemoWorkspace(){commit(seedDemo());}
export function useDemo(){
  const state=useSyncExternalStore(subscribe,getSnapshot,()=>initial);
  return {state,dispatch:(action:DemoAction)=>commit(reduceDemo(getSnapshot(),action)),reset:resetDemoWorkspace};
}
