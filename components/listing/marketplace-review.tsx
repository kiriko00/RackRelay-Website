import { Field, FormSection } from "./form-fields";
import { fieldGuidance } from "./field-info";
import { MarketplaceIdentity, MarketplaceMark } from "@/components/marketplace-identity";
import { marketplaces } from "@/lib/listing/config";
import { effectiveListing } from "@/lib/listing/validation";
import type { ListingFormState, MarketplaceDraft, MarketplaceId, OverrideField } from "@/lib/listing/types";
import type { ConnectionView } from "@/lib/connectors/views";
import { formProviderReview } from "@/lib/connectors/form-review";
import { providerFields } from "@/lib/connectors/fields";

export function MarketplaceReview({ form, photoCount, updateDraft,connections=[] }: { form: ListingFormState; photoCount: number; updateDraft: (id: MarketplaceId, changes: Partial<MarketplaceDraft>) => void;connections?:ConnectionView[] }) {
  return <FormSection title="Marketplace review" description="Review each destination independently. Missing information on one marketplace does not block another from being ready.">
    <p className="text-xs leading-5 text-muted-foreground">Official connector checks are separate from the internal draft baseline. Account/category requirements can still be rejected by the provider. Saving does not publish or send an update.</p>
    <div className="space-y-4">
      {marketplaces.filter(config => form.marketplaces[config.id].selected).map(config => {
        const draft = form.marketplaces[config.id];
        const effective = effectiveListing(form, config);
        const provider=config.id==="facebook"?"facebook_marketplace":config.id;
        const validation=formProviderReview(form,provider,photoCount,connections.find(v=>v.provider===provider));
        const issues = validation.issues;
        return <details key={config.id} className="rounded-md border border-border bg-surface">
          <summary className="cursor-pointer px-4 py-4 marker:text-muted-foreground"><span className="ml-2 inline-flex w-[calc(100%-2rem)] flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold"><MarketplaceIdentity id={config.id} /></span><span className={`text-xs font-medium ${issues.length ? "text-amber-700" : "text-emerald-700"}`}>{validation.state}</span></span></summary>
          <div className="space-y-5 border-t border-border px-4 py-5">
            {issues.length ? <ul className="list-inside list-disc text-xs leading-6 text-amber-800">{issues.map(issue => <li key={issue}>{issue}</li>)}</ul> : <p className="text-xs text-emerald-700">Ready for server-side validation when you request publishing. No external request has been made by this review.</p>}
            {(["title", "description", "price"] as OverrideField[]).map(field => {
              const overridden = draft.overrides[field] !== undefined;
              const label = field === "price" ? "Price (USD)" : field === "title" ? "Title" : "Description";
              return <div key={field} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><span className="text-muted-foreground">{overridden ? "Marketplace override" : "Using master value"}</span>
                  <button type="button" className="font-medium text-brand underline underline-offset-2" onClick={() => {
                    const overrides = { ...draft.overrides };
                    if (overridden) delete overrides[field];
                    else overrides[field] = effective[field];
                    updateDraft(config.id, { overrides });
                  }}>{overridden ? "Restore master value" : `Customize ${field}`}</button>
                </div>
                <Field id={`${config.id}-${field}`} label={`${config.name} ${label.toLowerCase()}`} labelIcon={<MarketplaceMark id={config.id} compact />} required info={field === "title" || field === "description" ? fieldGuidance[field] : undefined} value={effective[field]} multiline={field === "description"} type={field === "price" ? "number" : "text"} min={field === "price" ? "0.01" : undefined} step={field === "price" ? "0.01" : undefined} onChange={value => updateDraft(config.id, { overrides: { ...draft.overrides, [field]: value } })} hint={overridden ? "Customized for this marketplace." : "Edits apply to this marketplace only."} />
              </div>;
            })}
            <div className="space-y-4 border-t border-border pt-4"><h3 className="text-sm font-semibold">Marketplace configuration</h3>{(provider==="poshmark"||provider==="grailed"?[]:providerFields[provider]).map(field=><Field key={field.key} id={`${config.id}-${field.key}`} label={field.label} options={field.options} multiline={field.key==="aspects"||field.key==="attributes"||field.key==="item_attributes"||field.key==="depop_shipping"} value={draft.specifics[field.key]??""} hint={field.hint} onChange={value=>updateDraft(config.id,{specifics:{...draft.specifics,[field.key]:value}})}/>)}</div>
            {config.requirements.filter(field=>!(provider!=="poshmark"&&provider!=="grailed"&&providerFields[provider].some(p=>p.key===field.key))).map(requirement=><Field key={requirement.key} id={`${config.id}-${requirement.key}`} label={`${requirement.label} (internal draft baseline)`} options={requirement.options} value={draft.specifics[requirement.key]??""} onChange={value=>updateDraft(config.id,{specifics:{...draft.specifics,[requirement.key]:value}})}/>)}
          </div>
        </details>;
      })}
    </div>
  </FormSection>;
}
