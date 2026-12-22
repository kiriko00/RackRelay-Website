import { ListingWorkflow } from "@/components/listing/listing-workflow";
import { connectionViews } from "@/lib/connectors/server/views";
import { cookies } from "next/headers";
import { requireIdentity } from "@/lib/auth/server";
import { readPreferences } from "@/lib/onboarding/preferences";

export default async function CreateListingPage() {
  const identity=await requireIdentity(),raw=(await cookies()).get("crosslisting-preferences")?.value;
  return <ListingWorkflow preferred={readPreferences(raw,identity.id)} connections={await connectionViews()} />;
}
