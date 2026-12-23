import { Workspace } from "@/components/desk/workspace";
import { portfolioOnly } from "@/lib/release";

export const metadata = { title: "Browser workspace" };
export default function LocalWorkspace() {
  return <Workspace accounts={!portfolioOnly()} />;
}
