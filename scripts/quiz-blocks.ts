// Peças usadas pelos quizzes de venda da Cliva (Brasil e México).
import type { FlowStep, StepConfig, StepType } from "@/lib/types";

export interface Quiz {
  name: string;
  slug: string;
  procedure: string;
  description: string;
  settings: Record<string, unknown>;
  steps: FlowStep[];
}

// Ids estáveis para os blocos de dentro das seções (só vivem no JSON).
// `prefix` são 4 dígitos hexadecimais, um por quiz.
export function blocks(prefix: string) {
  let seq = 0;
  const child = (type: StepType, config: StepConfig): FlowStep => ({
    id: `${prefix}${String(++seq).padStart(4, "0")}-0000-4000-8000-000000000000`,
    flow_id: "",
    position: 0,
    type,
    config,
  });
  const step = (type: StepType, config: StepConfig, children?: FlowStep[]): FlowStep => ({
    ...child(type, config),
    ...(children ? { children } : {}),
  });
  return { child, step };
}
