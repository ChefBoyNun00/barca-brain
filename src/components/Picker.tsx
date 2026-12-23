"use client";

import type { Choice } from "./ChoiceChips";

type PickerProps<Id extends string> = {
  label: string;
  choices: readonly Choice<Id>[];
  value: Id;
  onChange: (id: Id) => void;
};

/** A choice in a small pill. It opens the phone's own list, so five options take the space of one. */
export function Picker<Id extends string>({ label, choices, value, onChange }: PickerProps<Id>) {
  return (
    <label className="picker">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value as Id)}>
        {choices.map((choice) => (
          <option key={choice.id} value={choice.id}>
            {choice.label}
          </option>
        ))}
      </select>
    </label>
  );
}
