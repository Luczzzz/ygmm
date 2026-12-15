import fs from 'node:fs';
import path from 'node:path';

export default class EvidenceReporter {
  entries = [];
  steps = new Map();
  onStepEnd(test, result, step) {
    if (step.category !== 'test.step') return;
    const entries = this.steps.get(test.id) || [];
    entries.push({ title: step.title, status: step.error ? 'failed' : 'passed', durationMs: step.duration, error: step.error?.message });
    this.steps.set(test.id, entries);
  }
  onTestEnd(test, result) {
    this.entries.push({
      title: test.titlePath().filter(Boolean).join(' > '),
      status: result.status,
      expectedStatus: test.expectedStatus,
      durationMs: result.duration,
      steps: this.steps.get(test.id) || [],
      errors: result.errors.map(error => error.message || String(error)),
      attachments: result.attachments.map(({ name, path: file, contentType }) => ({ name, path: file, contentType })),
    });
  }
  onEnd(result) {
    if (!this.entries.length) return; // --list is discovery, never new execution evidence.
    const directory = path.resolve('tests/browser/artifacts');
    fs.mkdirSync(directory, { recursive: true });
    const evidence = {
      issue: 91,
      generatedAt: new Date().toISOString(),
      baseURL: process.env.ACCEPTANCE_BASE_URL || 'https://localhost:18443',
      status: result.status,
      tests: this.entries,
      note: 'Only status=passed means executed successfully. Skipped/interrupted/not-run are not acceptance passes. No API business responses are mocked and no database assertions are used.',
    };
    fs.writeFileSync(path.join(directory, 'acceptance.json'), JSON.stringify(evidence, null, 2) + '\n');
    const rows = this.entries.map(entry => `| ${entry.title.replaceAll('|', '\\|')} | ${entry.status} | ${entry.durationMs} |`);
    const failures = this.entries.filter(entry => entry.errors.length).map(entry => `### ${entry.title}\n\n\`\`\`text\n${entry.errors.join('\n')}\n\`\`\``);
    fs.writeFileSync(path.join(directory, 'acceptance.md'), [
      '# Issue #91 browser acceptance evidence', '',
      `Generated: ${evidence.generatedAt}`, `Target: ${evidence.baseURL}`, `Run status: **${result.status}**`, '',
      evidence.note, '', '| Scenario | Actual status | Duration (ms) |', '| --- | --- | ---: |', ...rows, '', ...failures, '',
    ].join('\n'));
  }
}
