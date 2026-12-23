export function CodeInput({ label }: { label: string }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        type="text"
        name="code"
        className="control mt-2 block w-full tabular-nums tracking-widest"
        inputMode="numeric"
        autoComplete="one-time-code"
        required
        pattern="[0-9]{8}"
        minLength={8}
        maxLength={8}
      />
    </label>
  );
}
