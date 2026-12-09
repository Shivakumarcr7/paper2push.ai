export interface ExistingWorkItem {
  source: 'arXiv' | 'Semantic Scholar' | 'GitHub';
  title: string;
  url: string;
  year_or_stars: string;
  summary: string;
  solved_aspects: string;
  technical_gap: string;
  authors?: string;
  language?: string;
  overlap_score?: number;
}

export interface NoveltyReport {
  problem_statement: string;
  domain: string;
  mathematical_formulation: string;
  baseline_methods: string[];
  existing_works: ExistingWorkItem[];
  unsolved_gaps: string[];
  overlap_percentage: number;
  source_status?: Record<string, string>;
}

export interface ProjectBlueprint {
  id: string;
  rank: number;
  title: string;
  novelty_delta: string;
  tech_stack_combination: string[];
  model_architecture: string;
  dataset_strategy: string;
  evaluation_metrics: string[];
  summary_markdown: string;
  input_shape?: string;
  output_classes?: string;
  architecture_summary?: string;
  stack_overlap_ratio?: number;
}

export interface HealingRecord {
  attempt: number;
  error_bucket: string;
  traceback_excerpt: string;
  patched_file: string;
  patch_explanation: string;
  exit_code: number;
}

export interface EpochLoss {
  epoch: number;
  loss: number;
}

export interface AuditScorecard {
  novelty_coverage_score: number;
  build_stability_score: number;
  convergence_score: number;
  parameter_integrity_score: number;
  composite_index: number;
  monotonic_loss_verified: boolean;
  trainable_parameters: number;
  epoch_losses: EpochLoss[];
  healing_attempts_used: number;
  build_passed?: boolean;
  execution_time_sec?: number;
}

export type PipelineStage =
  | 'idle'
  | 'running_agent_1'
  | 'running_agent_2'
  | 'awaiting_approval'
  | 'running_agent_3'
  | 'self_healing'
  | 'running_agent_5'
  | 'verified'
  | 'failed';

export interface UploadedDoc {
  name: string;
  content: string;
}

export interface ArtifactState {
  run_id: string;
  dropbox_path?: string;
  dropbox_token?: string;
  github_token?: string;
  raw_documents: UploadedDoc[];
  student_skills: string[];
  stage: PipelineStage;
  novelty_report: NoveltyReport | null;
  proposed_blueprints: ProjectBlueprint[];
  approved_blueprint: ProjectBlueprint | null;
  generated_files: Record<string, string>;
  healing_history: HealingRecord[];
  healing_attempt: number;
  sandbox_passed: boolean;
  audit_scorecard: AuditScorecard | null;
  github_repo_url: string | null;
  zip_download_ready: boolean;
  logs: string[];
}

export type ErrorBucket =
  | 'Type I: Dependency / Import Error'
  | 'Type II: Tensor Shape / Dimension Mismatch'
  | 'Type III: Syntax / Deprecated API Error'
  | 'Type IV: Numerical Instability (NaN / Inf loss)';

export function classifyTracebackError(stderrText: string, stdoutText: string): ErrorBucket {
  const combined = `${stderrText}\n${stdoutText}`;
  if (/(ModuleNotFoundError|ImportError|No module named)/i.test(combined)) {
    return 'Type I: Dependency / Import Error';
  }
  if (/(shape|dimension|size mismatch|mat1 and mat2|broadcast)/i.test(combined)) {
    return 'Type II: Tensor Shape / Dimension Mismatch';
  }
  if (/(NaN|Inf|Numerical instability|diverged)/i.test(combined)) {
    return 'Type IV: Numerical Instability (NaN / Inf loss)';
  }
  return 'Type III: Syntax / Deprecated API Error';
}

export function parseDryRunLossLogs(stdoutText: string): {
  epochLosses: EpochLoss[];
  trainableParams: number;
} {
  const epochLosses: EpochLoss[] = [];
  let trainableParams = 0;

  for (const rawLine of stdoutText.split('\n')) {
    const line = rawLine.trim();
    if (line.startsWith('{') && line.endsWith('}')) {
      try {
        const parsed = JSON.parse(line);
        if (
          typeof parsed.epoch === 'number' &&
          typeof parsed.loss === 'number' &&
          !Number.isNaN(parsed.loss)
        ) {
          epochLosses.push({ epoch: parsed.epoch, loss: parsed.loss });
        }
        if (typeof parsed.trainable_params === 'number') {
          trainableParams = parsed.trainable_params;
        }
      } catch {
        continue;
      }
    }
  }

  return { epochLosses, trainableParams };
}

export function isMonotonicDecreasing(losses: EpochLoss[]): boolean {
  if (losses.length < 2) {
    return false;
  }
  for (let i = 0; i < losses.length - 1; i++) {
    if (losses[i].loss <= losses[i + 1].loss) {
      return false;
    }
  }
  return true;
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'using',
  'into',
  'your',
  'model',
]);

export function tokenizeText(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((w) => !STOP_WORDS.has(w));
}

export function computeTextOverlap(referenceText: string, candidateText: string): number {
  const refTokens = tokenizeText(referenceText);
  const candTokens = tokenizeText(candidateText);
  if (refTokens.length === 0 || candTokens.length === 0) return 0;

  const refCounts = new Map<string, number>();
  for (const t of refTokens) refCounts.set(t, (refCounts.get(t) || 0) + 1);

  const candCounts = new Map<string, number>();
  for (const t of candTokens) candCounts.set(t, (candCounts.get(t) || 0) + 1);

  let dot = 0;
  let normRef = 0;
  let normCand = 0;
  for (const v of refCounts.values()) normRef += v * v;
  for (const v of candCounts.values()) normCand += v * v;
  for (const [k, v] of refCounts.entries()) {
    const cv = candCounts.get(k);
    if (cv) dot += v * cv;
  }

  const denom = Math.sqrt(normRef) * Math.sqrt(normCand);
  if (denom === 0) return 0;
  return Math.round(Math.min(98, Math.max(5, (dot / denom) * 100)) * 10) / 10;
}

export function computeStackOverlap(planStack: string[], userSkills: string[]): number {
  const planSet = new Set(planStack.map((s) => s.trim().toLowerCase()).filter(Boolean));
  const userSet = new Set(userSkills.map((s) => s.trim().toLowerCase()).filter(Boolean));
  if (planSet.size === 0) return 0;
  let matches = 0;
  for (const item of planSet) {
    if (userSet.has(item)) matches += 1;
  }
  return Math.round((matches / planSet.size) * 1000) / 1000;
}

export function calculateCompositeScorecard(params: {
  existingWorksCount: number;
  unsolvedGapsCount: number;
  healingAttemptsUsed: number;
  epochLosses: EpochLoss[];
  trainableParameters: number;
  buildPassed?: boolean;
  executionTimeSec?: number;
}): AuditScorecard {
  const buildPassed = params.buildPassed ?? true;
  const monotonic = buildPassed && isMonotonicDecreasing(params.epochLosses);
  const noveltyCoverage = Math.min(
    98,
    68 + params.unsolvedGapsCount * 5 + Math.min(12, params.existingWorksCount * 2)
  );
  const buildStability = buildPassed ? Math.max(65, 100 - params.healingAttemptsUsed * 7) : 0;
  const convergence = buildPassed ? (monotonic ? 96 : 64) : 0;
  const paramIntegrity = buildPassed ? (params.trainableParameters >= 500 ? 95 : 70) : 0;

  const compositeIndex = Math.round(
    noveltyCoverage * 0.3 +
      buildStability * 0.25 +
      convergence * 0.25 +
      paramIntegrity * 0.2
  );

  return {
    novelty_coverage_score: noveltyCoverage,
    build_stability_score: buildStability,
    convergence_score: convergence,
    parameter_integrity_score: paramIntegrity,
    composite_index: compositeIndex,
    monotonic_loss_verified: monotonic,
    trainable_parameters: params.trainableParameters,
    epoch_losses: params.epochLosses,
    healing_attempts_used: params.healingAttemptsUsed,
    build_passed: buildPassed,
    execution_time_sec: params.executionTimeSec,
  };
}

export function combineBaselineWithSkills(
  baselineMethods: string[],
  studentSkills: string[]
): ProjectBlueprint[] {
  const skills = studentSkills.length > 0 ? studentSkills : ['Python', 'PyTorch', 'FastAPI'];
  const base0 = baselineMethods[0] || 'Single-script baseline';
  const base1 = baselineMethods[1] || 'Static threshold classifier';
  const base2 = baselineMethods[2] || 'Unverified training loop';

  const hasYolo = skills.some((s) => s.toLowerCase().includes('yolo'));
  const hasFastApi = skills.some((s) => s.toLowerCase().includes('fastapi'));
  const hasTransformers = skills.some((s) => s.toLowerCase().includes('transformer'));
  const hasOpencv = skills.some((s) => s.toLowerCase().includes('opencv'));

  const primaryStack = skills.slice(0, 4);
  const ratio = computeStackOverlap(primaryStack, skills);

  const bp1Title = hasYolo
    ? `YOLOv11 Feature Classifier with ${hasFastApi ? 'FastAPI' : 'REST'} Verification`
    : `Residual MLP Classifier with ${hasFastApi ? 'FastAPI' : 'PyTorch'} Smoke Test`;

  const bp2Title = hasTransformers
    ? 'Compact Attention Encoder Classifier on CPU'
    : 'Lightweight 1D ConvNet Feature Extractor & Classifier';

  const bp3Title = hasOpencv
    ? 'Compact 3-Block CNN Classifier with OpenCV Preprocessing'
    : 'Two-Layer Bottleneck Classifier with AdamW Regularization';

  return [
    {
      id: 'bp-1',
      rank: 1,
      title: bp1Title,
      novelty_delta: `Replaces ${base0} with a modular PyTorch nn.Module, explicit tensor shape checks, and reproducible 3-epoch CPU verification.`,
      tech_stack_combination: primaryStack,
      model_architecture: 'ResidualMLPClassifier: Linear(32->64) -> 2x Residual ReLU Blocks -> Linear(64->4)',
      architecture_summary: 'Linear projection with two residual ReLU blocks and LayerNorm',
      input_shape: '(batch, 32)',
      output_classes: '4 classes',
      stack_overlap_ratio: ratio,
      dataset_strategy: 'Diagonal-covariance synthetic Gaussian clusters matching (batch, 32) for fast CPU dry-run validation.',
      evaluation_metrics: ['Cross-Entropy Loss', 'Classification Accuracy', 'CPU Dry-Run Time'],
      summary_markdown: `Implements a clean, runnable PyTorch classifier replacing brittle ${base0} code.\n\nIncludes deterministic diagonal-covariance synthetic data generation so you can verify training and convergence on CPU in seconds before plugging in your real dataset.`,
    },
    {
      id: 'bp-2',
      rank: 2,
      title: bp2Title,
      novelty_delta: `Upgrades ${base1} with local sequence/feature convolutions and adaptive pooling that generalize across feature windows.`,
      tech_stack_combination: primaryStack,
      model_architecture: 'CompactConv1dNet: Conv1d(1->16, k=3) -> ReLU -> Conv1d(16->32, k=3) -> AdaptiveAvgPool1d -> Linear(32->4)',
      architecture_summary: 'Two-stage 1D ConvNet with AdaptiveAvgPool1d and linear head',
      input_shape: '(batch, 1, 32)',
      output_classes: '4 classes',
      stack_overlap_ratio: ratio,
      dataset_strategy: 'Compact latent-to-sequence synthetic signal generator with independent per-feature Gaussian noise.',
      evaluation_metrics: ['Cross-Entropy Loss', 'Macro F1-Score', 'Trainable Parameters'],
      summary_markdown: `Designed to capture local correlations missed by ${base1} while keeping CPU training under 5 seconds.\n\nAdaptive average pooling ensures the classifier accepts variable sequence widths without manual reshaping.`,
    },
    {
      id: 'bp-3',
      rank: 3,
      title: bp3Title,
      novelty_delta: `Simplifies ${base2} into a minimal, well-regularized baseline with deterministic seeding and pinned dependencies.`,
      tech_stack_combination: primaryStack,
      model_architecture: 'BottleneckMLP: Linear(32->64) -> LayerNorm -> ReLU -> Dropout(0.1) -> Linear(64->4)',
      architecture_summary: 'Normalized bottleneck MLP with AdamW weight decay',
      input_shape: '(batch, 32)',
      output_classes: '4 classes',
      stack_overlap_ratio: ratio,
      dataset_strategy: 'Balanced diagonal-covariance synthetic clusters with deterministic train batch shuffling.',
      evaluation_metrics: ['Monotonic Loss Slope', 'Parameter Count', 'Dry-Run Exit Status'],
      summary_markdown: `Provides a clean, minimal PyTorch baseline replacing ${base2}.\n\nFocuses on fast iteration, pinned requirements, and verified gradient flow without extra architectural overhead.`,
    },
  ];
}

export function computeBlueprintScores(
  blueprint: ProjectBlueprint,
  studentSkills: string[],
  baselineOverlapPct = 45
): { noveltyScore: number; stackFitScore: number; combinedScore: number } {
  const rankBonus = blueprint.rank === 1 ? 7 : blueprint.rank === 2 ? 3 : 0;
  const noveltyScore = Math.max(
    60,
    Math.min(96, Math.round(92 - baselineOverlapPct * 0.25 + rankBonus))
  );
  const overlapRatio =
    blueprint.stack_overlap_ratio ??
    computeStackOverlap(blueprint.tech_stack_combination, studentSkills);
  const stackFitScore = Math.round(overlapRatio * 100);
  const combinedScore = Math.round(noveltyScore * 0.5 + stackFitScore * 0.5);

  return { noveltyScore, stackFitScore, combinedScore };
}

export async function computeArtifactSha256(files: Record<string, string>): Promise<string> {
  const entries = Object.keys(files)
    .sort()
    .map((key) => `${key}\n${files[key]}`)
    .join('\n---\n');
  if (!entries) {
    return '0'.repeat(64);
  }
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(entries);
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0x811c9dc5;
  for (let i = 0; i < entries.length; i++) {
    h1 ^= entries.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return Math.abs(h1).toString(16).padStart(64, '0');
}
