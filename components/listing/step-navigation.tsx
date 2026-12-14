export const steps = ["Item details", "Photos & specifics", "Pricing & shipping", "Select marketplaces", "Marketplace review", "Review & finish"] as const;

export function StepNavigation({ step, navigate }: { step: number; navigate: (step: number) => void }) {
  return <nav aria-label="Listing creation steps" className="editor-progress"><ol>{steps.map((label, index) => <li key={label}><button type="button" onClick={() => navigate(index)} aria-current={step === index ? "step" : undefined}><span className="step-number" aria-hidden="true">{String(index + 1).padStart(2,"0")}</span><span>{label}</span>{step === index ? <span className="sr-only">, current step</span> : null}</button></li>)}</ol></nav>;
}
