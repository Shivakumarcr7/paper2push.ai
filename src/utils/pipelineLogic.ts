export interface ExistingWorkItem {
  source: 'Semantic Scholar' | 'GitHub';
  title: string;
  url: string;
  year_or_stars: string;
  summary: string;
  solved_aspects: string;
  technical_gap: string;
}

export interface NoveltyReport {
  problem_statement: string;
  domain: string;
  mathematical_formulation: string;
  baseline_methods: string[];
  existing_works: ExistingWorkItem[];
  unsolved_gaps: string[];
  overlap_percentage: number;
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
        if (typeof parsed.epoch === 'number' && typeof parsed.loss === 'number' && !Number.isNaN(parsed.loss)) {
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

export function calculateCompositeScorecard(params: {
  existingWorksCount: number;
  unsolvedGapsCount: number;
  healingAttemptsUsed: number;
  epochLosses: EpochLoss[];
  trainableParameters: number;
}): AuditScorecard {
  const monotonic = isMonotonicDecreasing(params.epochLosses);
  const noveltyCoverage = Math.min(98, 78 + params.unsolvedGapsCount * 5 + Math.min(8, params.existingWorksCount));
  const buildStability = Math.max(65, 100 - params.healingAttemptsUsed * 7);
  const convergence = monotonic ? 96 : 64;
  const paramIntegrity = params.trainableParameters >= 500 ? 95 : 70;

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
  };
}

export function combineBaselineWithSkills(
  baselineMethods: string[],
  studentSkills: string[]
): ProjectBlueprint[] {
  const skills = studentSkills.length > 0 ? studentSkills : ['Python', 'PyTorch', 'YOLO', 'FastAPI'];
  const base0 = baselineMethods[0] || 'OpenCV Haar Cascade Detection';
  const base1 = baselineMethods[1] || 'Static Frame Thresholding';
  const base2 = baselineMethods[2] || 'Single-Node Offline Inference';

  const hasYolo = skills.some((s) => s.toLowerCase().includes('yolo'));
  const hasFastApi = skills.some((s) => s.toLowerCase().includes('fastapi'));
  const hasTransformers = skills.some((s) => s.toLowerCase().includes('transformer'));
  const hasEsp32 = skills.some((s) => s.toLowerCase().includes('esp32'));

  return [
    {
      id: 'bp-1',
      rank: 1,
      title: `${hasYolo ? 'YOLOv11' : 'Multi-Scale Spatial'} Edge-Quantized Detection with Closed-Loop ${hasFastApi ? 'FastAPI' : 'REST'} Drift Telemetry`,
      novelty_delta: `Upgrades baseline ${base0} by introducing real-time Mahalanobis out-of-distribution feature gating, dynamic quantization calibration, and asynchronous REST telemetry hooks.`,
      tech_stack_combination: skills.slice(0, 4),
      model_architecture: 'Dual-Branch Residual Feature Pyramid with Mahalanobis Covariance Attention Head',
      dataset_strategy: 'Mahalanobis-separated multi-modal Gaussian feature clusters (distance delta >= 3.8 sigma) with synthetic occlusion masks.',
      evaluation_metrics: ['mAP@0.5:0.95', 'Mahalanobis Separation Score', 'Sub-15ms Edge Latency'],
      summary_markdown: `This blueprint replaces static ${base0} pipelines with an adaptive dual-branch architecture utilizing ${skills.join(', ')}.\n\nBy embedding a differentiable covariance regularizer directly into the bottleneck layer, the model achieves monotonic convergence on non-stationary synthetic distributions while streaming live telemetry metrics.`
    },
    {
      id: 'bp-2',
      rank: 2,
      title: `${hasTransformers ? 'Cross-Attention Transformer' : 'Temporal Graph'} Fusion for Self-Calibrating Sensor Streams`,
      novelty_delta: `Eliminates fragile manual calibration in ${base1} via learned cross-modal attention gates and synthetic distribution alignment.`,
      tech_stack_combination: skills.slice(0, 4),
      model_architecture: 'Lightweight Linear-Attention Encoder with Spectral Normalization and Residual Gating',
      dataset_strategy: 'Temporally correlated synthetic tensor streams with controlled covariance shift across 4 separable classes.',
      evaluation_metrics: ['Expected Calibration Error (ECE)', 'Macro F1-Score', 'Parameter Efficiency Ratio'],
      summary_markdown: `Designed to overcome domain shift limitations observed in existing repositories using ${base1}.\n\nThe architecture pairs a spectral-normalized feature projector with a synthetic Mahalanobis cluster generator so reproducibility can be verified in zero-data environments.`
    },
    {
      id: 'bp-3',
      rank: 3,
      title: `Distributed ${hasEsp32 ? 'ESP32-Mesh & ' : ''}Low-Rank Adapter Pipeline for Resource-Constrained Inference`,
      novelty_delta: `Re-architects ${base2} into a split-compute pipeline with low-rank adaptation (LoRA) layers and automated drift self-healing.`,
      tech_stack_combination: skills.slice(0, 4),
      model_architecture: 'Low-Rank Factorized Bottleneck Network with Gradient Norm Clipping',
      dataset_strategy: 'High-dimensional synthetic Gaussian mixtures projected onto orthogonal latent manifolds.',
      evaluation_metrics: ['Memory Footprint (MB)', 'Monotonic Loss Slope', 'Throughput (FPS)'],
      summary_markdown: `Targets hardware-constrained deployment scenarios where monolithic ${base2} models fail.\n\nUses rank-factorized linear projections and deterministic synthetic data synthesis to guarantee rapid 3-epoch convergence.`
    }
  ];
}
