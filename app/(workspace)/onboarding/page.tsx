import { cookies } from "next/headers";
import { requireIdentity } from "@/lib/auth/server";
import { Onboarding } from "@/components/onboarding";
import { readPreferences } from "@/lib/onboarding/preferences";
export default async function OnboardingPage(){const owner=await requireIdentity();const raw=(await cookies()).get("crosslisting-preferences")?.value;return <Onboarding owner={owner.id} initial={readPreferences(raw,owner.id)}/>;}
