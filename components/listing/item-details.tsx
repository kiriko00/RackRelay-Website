import { Field,FormSection } from "./form-fields";
import { fieldGuidance } from "./field-info";
import { categoryConfig } from "@/lib/listing/config";
import { categories,type FieldErrors,type MasterItem } from "@/lib/listing/types";
export interface MasterFormProps {master:MasterItem;errors:FieldErrors;update:(changes:Partial<MasterItem>)=>void}
export function ItemDetails({master,errors,update}:MasterFormProps) {
  const category=master.category?categoryConfig[master.category]:undefined;
  return <FormSection title="Item details" description="Start with the essentials. Master information is shared across your marketplaces.">
    <Field id="title" label="Listing title" required info={fieldGuidance.title} value={master.title} onChange={title=>update({title})} error={errors.title} placeholder="e.g. Vintage indigo denim jacket"/>
    <Field id="description" label="Description" required info={fieldGuidance.description} multiline value={master.description} onChange={description=>update({description})} error={errors.description}/>
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <Field id="category" label="Category" required options={categories} value={master.category} onChange={category=>update({category:category as MasterItem["category"],subcategory:""})} error={errors.category}/>
      {category?<Field id="subcategory" label="Subcategory" options={category.subcategories} value={master.subcategory} onChange={subcategory=>update({subcategory})}/>:null}
      <Field id="condition" label="Condition" required info={fieldGuidance.condition} options={["New with tags","New without tags","Excellent","Good","Fair"]} value={master.condition} onChange={condition=>update({condition})} error={errors.condition}/>
      <Field id="brand" label="Brand" value={master.brand} onChange={brand=>update({brand})} placeholder="Brand or unbranded"/>
      <Field id="size" label={category?.sizeLabel??"Size"} value={master.size} onChange={size=>update({size})}/>
      <Field id="color" label="Color" value={master.color} onChange={color=>update({color})}/>
    </div>
    <details className="border-t border-border pt-5"><summary className="text-sm font-medium">Additional details & internal SKU (optional)</summary><div className="mt-5 space-y-5"><div className="grid gap-5 sm:grid-cols-2">
      <Field id="department" label="Department / intended wearer" options={["Women","Men","Unisex","Kids","Not applicable"]} value={master.department} onChange={department=>update({department})}/>
      <Field id="material" label="Material" value={master.material} onChange={material=>update({material})}/>
      <Field id="sku" label="SKU (optional)" info={fieldGuidance.sku} value={master.sku} onChange={sku=>update({sku})} placeholder="JKT-042"/>
    </div><Field id="condition-notes" label="Condition notes" multiline value={master.conditionNotes} onChange={conditionNotes=>update({conditionNotes})} placeholder="Describe wear, repairs, or other details a buyer should know."/></div></details>
  </FormSection>;
}
