interface ToggleProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** En av/på-rad: texten till vänster och en stor brytare till höger, grön när den är på (#339). */
export function Toggle({ id, label, checked, onChange }: ToggleProps) {
  return (
    <label class="toggle" for={id}>
      <span>{label}</span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.currentTarget.checked)}
      />
    </label>
  );
}
