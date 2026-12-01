import { DISABLED_OPTION_VALUES, INPUT_ISSUE_VALUE, conciseOptionLabel } from "@/lib/diagnosis-option-labels";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { DiagnosisDefinition, DiagnosisQuestion } from "@/types/diagnosis";

function isConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export async function listDiagnoses(): Promise<Array<Pick<DiagnosisDefinition, "id" | "slug" | "title" | "description" | "questionCount">>> {
  if (!isConfigured()) return [];
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("diagnoses")
    .select("id, slug, title, description, question_count")
    .eq("status", "published")
    .order("display_order", { ascending: true });

  if (error) {
    console.error("[diagnosis] list failed", error.message);
    return [];
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    description: typeof row.description === "string" ? row.description : null,
    questionCount: Number(row.question_count ?? 0),
  }));
}

export async function getDiagnosisBySlug(slug: string): Promise<DiagnosisDefinition | null> {
  if (!isConfigured()) throw new Error("diagnosis_service_unavailable");
  const supabase = getSupabaseServerClient();
  const { data: diagnosis, error } = await supabase
    .from("diagnoses")
    .select("id, slug, title, description, diagnosis_type, question_count")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error) {
    console.error("[diagnosis] detail failed", error.message);
    throw new Error("diagnosis_service_unavailable");
  }
  if (!diagnosis) return null;

  const { data: questions, error: questionError } = await supabase
    .from("diagnosis_questions")
    .select("id, prompt, help_text, display_order, diagnosis_options(id, label, value, score_payload, display_order)")
    .eq("diagnosis_id", diagnosis.id)
    .eq("status", "published")
    .order("display_order", { ascending: true });

  if (questionError) {
    console.error("[diagnosis] questions failed", questionError.message);
    throw new Error("diagnosis_service_unavailable");
  }

  const mapped: DiagnosisQuestion[] = (questions ?? []).map((row) => {
    const options = (Array.isArray(row.diagnosis_options) ? row.diagnosis_options : []).filter((item) => !DISABLED_OPTION_VALUES.includes(String(item.value)));
    return {
      id: String(row.id),
      prompt: String(row.prompt),
      helpText: typeof row.help_text === "string" ? row.help_text : null,
      sortOrder: Number(row.display_order ?? 0),
      options: options
        .map((option) => {
          const scorePayload =
            option.score_payload && typeof option.score_payload === "object"
              ? (option.score_payload as Record<string, number>)
              : {};
          return {
            id: String(option.id),
            // 表示文のみ質問ごとの実戦向け文言に差し替える。id・value・scorePayload は変更しない。
            label: conciseOptionLabel(scorePayload, String(option.value), String(option.label), options.some((item) => String(item.value) === INPUT_ISSUE_VALUE)),
            value: String(option.value),
            scorePayload,
            displayOrder: Number(option.display_order ?? 0),
          };
        })
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map(({ displayOrder: _displayOrder, ...option }) => option),
    };
  });

  if (mapped.some((question) => question.options.length === 0)) {
    throw new Error("diagnosis_questions_incomplete");
  }
  if (Number(diagnosis.question_count ?? mapped.length) !== mapped.length) {
    throw new Error("diagnosis_questions_incomplete");
  }

  return {
    id: String(diagnosis.id),
    slug: String(diagnosis.slug),
    title: String(diagnosis.title),
    description: typeof diagnosis.description === "string" ? diagnosis.description : null,
    diagnosisType: String(diagnosis.diagnosis_type ?? "improvement"),
    questionCount: Number(diagnosis.question_count ?? mapped.length),
    questions: mapped,
  };
}

export function aggregateDiagnosisScores(payloads: Array<Record<string, number>>) {
  const totals: Record<string, number> = {};
  for (const payload of payloads) {
    for (const [key, value] of Object.entries(payload)) totals[key] = (totals[key] ?? 0) + Number(value || 0);
  }
  return totals;
}
