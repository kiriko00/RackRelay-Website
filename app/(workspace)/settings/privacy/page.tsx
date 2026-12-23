import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireIdentity } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Data requests" };
const labels = {
  export: "Copy of my account data",
  delete: "Account deletion",
  question: "Privacy question",
};
const messages = {
  saved: "Request submitted. You can check its status and read replies here.",
  duplicate: "You have an open request of that type. Check its status below.",
  invalid: "Choose a request and keep your message under 1,500 characters.",
  failed: "Unable to submit your request. Please try again.",
};
async function submit(data: FormData) {
  "use server";
  const { id } = await requireIdentity();
  const kind = data.get("kind");
  const details = String(data.get("details") ?? "").trim();
  if (
    (kind !== "export" && kind !== "delete" && kind !== "question") ||
    details.length > 1500 ||
    (kind === "question" && !details) ||
    details.includes("\0")
  )
    redirect("/settings/privacy?result=invalid");
  const db = await createClient();
  const { data: record, error } = await db
    .from("privacy_requests")
    .insert({ kind, details })
    .select("id,user_id")
    .single();
  if (error || record?.user_id !== id)
    redirect(
      "/settings/privacy?result=" +
        (error?.code === "23505" ? "duplicate" : "failed"),
    );
  revalidatePath("/settings/privacy");
  redirect("/settings/privacy?result=saved");
}
export default async function PrivacyRequests({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  const { id } = await requireIdentity();
  const db = await createClient();
  const { data, error } = await db
    .from("privacy_requests")
    .select("id,kind,details,status,response,created_at")
    .eq("user_id", id)
    .order("created_at", { ascending: false });
  const result = (await searchParams).result;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/settings" className="text-brand underline">
        Settings
      </Link>
      <h1 className="text-2xl font-semibold">Private data requests</h1>
      <p>
        Only you and the Rackrelay operator can read these requests. Deletion
        requires a review. Submitting this form keeps your account and data
        intact.
      </p>
      {result && Object.hasOwn(messages, result) && (
        <p role="status">{messages[result as keyof typeof messages]}</p>
      )}
      <form action={submit} className="panel space-y-5 p-5">
        <label className="block">
          Request type
          <select
            className="control mt-2 w-full"
            name="kind"
            required
            defaultValue=""
          >
            <option disabled value="">
              Choose a request
            </option>
            {Object.entries(labels).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          Message
          <textarea
            name="details"
            rows={4}
            maxLength={1500}
            className="control mt-2 w-full"
            placeholder="Include details for a question. Never send passwords or sign-in links."
          />
        </label>
        <button className="button button-primary">Submit request</button>
      </form>
      <h2 className="text-xl font-semibold">Your requests</h2>
      {error ? (
        <p role="alert">Your request history could not be loaded.</p>
      ) : !data.length ? (
        <p>No requests yet.</p>
      ) : (
        data.map((row) => (
          <article className="panel space-y-3 p-5" key={row.id}>
            <h3 className="font-semibold">{labels[row.kind]}</h3>
            <p className="text-sm capitalize">
              {row.status}{" "}
              <time dateTime={row.created_at}>
                {row.created_at.slice(0, 10)}
              </time>
            </p>
            <p className="whitespace-pre-wrap break-words">{row.details}</p>
            {row.response && (
              <div>
                <h4 className="font-semibold">Operator reply</h4>
                <p className="whitespace-pre-wrap break-words">
                  {row.response}
                </p>
              </div>
            )}
          </article>
        ))
      )}
    </div>
  );
}
