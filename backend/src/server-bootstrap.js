const moduleEvaluationDiagnostic = Object.freeze({
  phase: 'module_evaluation',
  category: 'UNKNOWN',
});
const serializedModuleEvaluationDiagnostic = JSON.stringify(moduleEvaluationDiagnostic);

export async function runServerBootstrap({
  loadStartup = () => import('./server-runtime.js'),
  writeDiagnostic = (line) => process.stderr.write(`${line}\n`),
  processRef = process,
} = {}) {
  try {
    await loadStartup();
    return true;
  } catch {
    // Never inspect or serialize the import error. It may contain environment,
    // connection, or other sensitive details.
    try {
      writeDiagnostic(serializedModuleEvaluationDiagnostic);
    } catch {
      // Preserve the non-zero exit even if the diagnostic sink is unavailable.
    }
    processRef.exitCode = 1;
    return false;
  }
}
