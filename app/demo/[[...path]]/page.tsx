import { DemoWorkspace } from "@/components/demo/demo-workspace";
export const metadata={title:"Interactive demo | Crosslisting",robots:{index:false,follow:false}};
export default async function DemoPage({params,searchParams}:{params:Promise<{path?:string[]}>;searchParams:Promise<Record<string,string|undefined>>}) {
  return <DemoWorkspace path={(await params).path??["dashboard"]} search={await searchParams}/>;
}
