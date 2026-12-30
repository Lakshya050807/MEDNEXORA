/**
 * Checks the authoritative attempt parent and every question-bank provenance
 * reference. Legacy attempts without a parent must have bank provenance;
 * missing parents/banks fail closed.
 */
export function createAttemptAccessChecker({ loadMockTest, loadQuestionBank, checkProductAccess }) {
  return async function checkAttemptAccess(attempt, studentId) {
    let parent = null;
    const hasMockTest = Boolean(attempt?.mockTest);
    const hasQuestionBank = Boolean(attempt?.questionBank);

    if (hasMockTest) parent = await loadMockTest(attempt.mockTest);
    else if (hasQuestionBank) parent = await loadQuestionBank(attempt.questionBank);

    if ((hasMockTest || hasQuestionBank) && !parent) return false;
    if (parent?.product && !(await checkProductAccess(parent.product, studentId)).allowed) return false;

    const bankIds = [...new Set((attempt?.questions ?? [])
      .map((question) => question?.bankId)
      .filter((bankId) => bankId != null)
      .map((bankId) => String(bankId._id ?? bankId.id ?? bankId)))];

    // Parent-linked attempts may have no per-question bank IDs in older data.
    // Validate all bank IDs that are present, so a parent cannot mask a bank.
    if (!hasMockTest && !hasQuestionBank && bankIds.length === 0) return false;

    for (const bankId of bankIds) {
      const bank = await loadQuestionBank(bankId);
      if (!bank) return false;
      if (bank.product && !(await checkProductAccess(bank.product, studentId)).allowed) return false;
    }
    return true;
  };
}
