import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { ScreenerQuestion } from "@/data/jobsTaxonomy";

type Props = {
  question: ScreenerQuestion;
  value: string;
  onChange: (v: string) => void;
  error?: string;
};

const ScreenerQuestionField = ({ question, value, onChange, error }: Props) => {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm">
        {question.label}
        {question.required && <span className="text-destructive ml-0.5">*</span>}
      </Label>
      {question.kind === "yes_no" && (
        <RadioGroup value={value} onValueChange={onChange} className="flex gap-4">
          {["Yes", "No"].map((opt) => (
            <label key={opt} className="flex items-center gap-2 text-sm cursor-pointer">
              <RadioGroupItem value={opt} id={`${question.id}-${opt}`} />
              {opt}
            </label>
          ))}
        </RadioGroup>
      )}
      {question.kind === "single_choice" && (
        <RadioGroup value={value} onValueChange={onChange} className="flex flex-wrap gap-3">
          {(question.options ?? []).map((opt) => (
            <label key={opt} className="flex items-center gap-2 text-sm cursor-pointer">
              <RadioGroupItem value={opt} id={`${question.id}-${opt}`} />
              {opt}
            </label>
          ))}
        </RadioGroup>
      )}
      {question.kind === "short_text" && (
        <Input value={value} onChange={(e) => onChange(e.target.value)} maxLength={200} />
      )}
      {question.kind === "number" && (
        <Input type="number" min={0} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
};

export default ScreenerQuestionField;
