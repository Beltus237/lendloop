import { TOOL_CATEGORIES, type ToolCategory } from "@convex/lib/constants";
import { PillGroup } from "@/components/ui/PillGroup";
import { sentenceCase } from "@/lib/text";

const OPTIONS = [
  { value: "all" as const, label: "All" },
  ...TOOL_CATEGORIES.map((category) => ({ value: category, label: sentenceCase(category) })),
];

interface CategoryFilterProps {
  value: ToolCategory | undefined;
  onChange: (category: ToolCategory | undefined) => void;
}

export function CategoryFilter({ value, onChange }: CategoryFilterProps) {
  return (
    <PillGroup
      label="Filter by category"
      options={OPTIONS}
      value={value ?? "all"}
      onChange={(choice) => onChange(choice === "all" ? undefined : choice)}
    />
  );
}
