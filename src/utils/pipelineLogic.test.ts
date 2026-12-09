import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTracebackError,
  parseDryRunLossLogs,
  isMonotonicDecreasing,
  calculateCompositeScorecard,
  combineBaselineWithSkills,
  computeStackOverlap,
  computeTextOverlap,
} from './pipelineLogic';

test('classifyTracebackError routes tracebacks into the 4 error buckets', () => {
  assert.equal(
    classifyTracebackError('ModuleNotFoundError: No module named "ultralytics"', ''),
    'Type I: Dependency / Import Error'
  );
  assert.equal(
    classifyTracebackError('ValueError: shapes (32,64) and (96,64) not aligned: 64 (dim 1) != 96 (dim 0)', ''),
    'Type II: Tensor Shape / Dimension Mismatch'
  );
  assert.equal(
    classifyTracebackError('SyntaxError: invalid syntax on line 14', ''),
    'Type III: Syntax / Deprecated API Error'
  );
  assert.equal(
    classifyTracebackError('', '{"epoch": 2, "loss": NaN} Numerical instability detected'),
    'Type IV: Numerical Instability (NaN / Inf loss)'
  );
});

test('parseDryRunLossLogs extracts JSON step metrics and monotonic loss verification', () => {
  const sampleStdout = `
{"epoch": 1, "loss": 1.3842, "trainable_params": 6532}
{"epoch": 2, "loss": 0.8914, "trainable_params": 6532}
{"epoch": 3, "loss": 0.5128, "trainable_params": 6532}
`;
  const parsed = parseDryRunLossLogs(sampleStdout);
  assert.equal(parsed.epochLosses.length, 3);
  assert.equal(parsed.trainableParams, 6532);
  assert.equal(isMonotonicDecreasing(parsed.epochLosses), true);
  assert.equal(
    isMonotonicDecreasing([
      { epoch: 1, loss: 0.7 },
      { epoch: 2, loss: 0.82 },
    ]),
    false
  );
});

test('calculateCompositeScorecard produces bounded 0-100 index and gates failed builds', () => {
  const passed = calculateCompositeScorecard({
    existingWorksCount: 4,
    unsolvedGapsCount: 3,
    healingAttemptsUsed: 1,
    epochLosses: [
      { epoch: 1, loss: 1.2 },
      { epoch: 2, loss: 0.8 },
      { epoch: 3, loss: 0.45 },
    ],
    trainableParameters: 6532,
    buildPassed: true,
  });

  assert.equal(passed.monotonic_loss_verified, true);
  assert.ok(passed.composite_index >= 80 && passed.composite_index <= 100);

  const failed = calculateCompositeScorecard({
    existingWorksCount: 4,
    unsolvedGapsCount: 3,
    healingAttemptsUsed: 1,
    epochLosses: [],
    trainableParameters: 0,
    buildPassed: false,
  });
  assert.equal(failed.build_stability_score, 0);
  assert.equal(failed.convergence_score, 0);
  assert.equal(failed.monotonic_loss_verified, false);
});

test('combineBaselineWithSkills computes deterministic stack overlap and tailored plans', () => {
  const blueprints = combineBaselineWithSkills(
    ['OpenCV Haar Cascades', 'Static Frame Thresholding', 'Offline Inference'],
    ['Python', 'YOLO', 'FastAPI', 'PyTorch']
  );

  assert.equal(blueprints.length, 3);
  assert.equal(blueprints[0].rank, 1);
  assert.ok(blueprints[0].title.includes('YOLOv11'));
  assert.ok(blueprints[0].title.includes('FastAPI'));
  assert.equal(blueprints[0].stack_overlap_ratio, 1);
  assert.equal(computeStackOverlap(['PyTorch', 'ROS2'], ['PyTorch']), 0.5);
  assert.ok(computeTextOverlap('pytorch image classifier', 'pytorch image classifier benchmark') > 50);
});
