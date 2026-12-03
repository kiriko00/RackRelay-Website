import { ListingWorkflow } from "@/components/listing/listing-workflow";
import { connectionViews } from "@/lib/connectors/server/views";

export default async function CreateListingPage() {
  return <ListingWorkflow connections={await connectionViews()} />;
}
