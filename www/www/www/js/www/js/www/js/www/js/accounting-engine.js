
import {
  getDatabase,
  runSQL,
  querySQL
} from "./database.js";

function createId() {
  return "rex-" + Date.now().toString(36) +
    "-" + Math.random().toString(36).slice(2, 10);
}

function currentTimestamp() {
  return new Date().toISOString();
}

function validateLines(lines) {
  if (!Array.isArray(lines) || lines.length < 2) {
    throw new Error("يجب إدخال سطرين على الأقل في القيد.");
  }

  let totalDebit = 0;
  let totalCredit = 0;

  for (const line of lines) {
    if (!line.accountId) {
      throw new Error("يجب اختيار حساب لكل سطر.");
    }

    const debit = Number(line.debit || 0);
    const credit = Number(line.credit || 0);

    if (
      !Number.isFinite(debit) ||
      !Number.isFinite(credit) ||
      debit < 0 ||
      credit < 0
    ) {
      throw new Error("المبالغ المدخلة غير صحيحة.");
    }

    if (debit > 0 && credit > 0) {
      throw new Error("لا يمكن تسجيل مدين ودائن في السطر نفسه.");
    }

    if (debit === 0 && credit === 0) {
      throw new Error("يجب إدخال مبلغ في كل سطر.");
    }

    totalDebit += debit;
    totalCredit += credit;
  }

  if (
    totalDebit <= 0 ||
    Math.abs(totalDebit - totalCredit) > 0.000001
  ) {
    throw new Error("القيد غير متوازن. راجع المدين والدائن.");
  }

  return {
    totalDebit,
    totalCredit
  };
}

export async function createDraftEntry(data) {
  getDatabase();

  const {
    entryType,
    operationType,
    entryDate,
    description = "",
    lines
  } = data;

  if (!entryType || !operationType || !entryDate) {
    throw new Error("أكمل بيانات القيد الأساسية.");
  }

  const totals = validateLines(lines);
  const entryId = createId();
  const createdAt = currentTimestamp();

  const result = await querySQL(
    "SELECT COUNT(*) AS total FROM journal_entries"
  );

  const entryNumber = Number(result.values?.[0]?.total || 0) + 1;

  await runSQL(
    `INSERT INTO journal_entries (
      id, entry_number, entry_type, operation_type,
      entry_date, description, status,
      correction_of_entry_id, correction_reason,
      created_at, posted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      entryId,
      entryNumber,
      entryType,
      operationType,
      entryDate,
      description,
      "draft",
      null,
      null,
      createdAt,
      null
    ]
  );

  for (const line of lines) {
    await runSQL(
      `INSERT INTO journal_lines (
        id, entry_id, account_id,
        debit, credit, description
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        createId(),
        entryId,
        line.accountId,
        Number(line.debit || 0),
        Number(line.credit || 0),
        line.description || ""
      ]
    );
  }

  return {
    id: entryId,
    entryNumber,
    totalDebit: totals.totalDebit,
    totalCredit: totals.totalCredit,
    status: "draft"
  };
}

export async function getEntry(entryId) {
  getDatabase();

  const entries = await querySQL(
    "SELECT * FROM journal_entries WHERE id = ?",
    [entryId]
  );

  if (!entries.values?.length) {
    return null;
  }

  const lines = await querySQL(
    "SELECT * FROM journal_lines WHERE entry_id = ?",
    [entryId]
  );

  return {
    ...entries.values[0],
    lines: lines.values || []
  };
}

export async function postEntry(entryId) {
  getDatabase();

  const entry = await getEntry(entryId);

  if (!entry) {
    throw new Error("القيد غير موجود.");
  }

  if (entry.status !== "draft") {
    throw new Error("لا يمكن ترحيل هذا القيد.");
  }

  const totals = validateLines(
    entry.lines.map(line => ({
      accountId: line.account_id,
      debit: line.debit,
      credit: line.credit
    }))
  );

  if (
    Math.abs(totals.totalDebit - totals.totalCredit) > 0.000001
  ) {
    throw new Error("تعذر ترحيل قيد غير متوازن.");
  }

  await runSQL(
    `UPDATE journal_entries
     SET status = ?, posted_at = ?
     WHERE id = ? AND status = ?`,
    ["posted", currentTimestamp(), entryId, "draft"]
  );

  return await getEntry(entryId);
}

export async function createReversalDraft(
  originalEntryId,
  reason,
  reversalDate
) {
  if (!reason || !reason.trim()) {
    throw new Error("يجب كتابة سبب القيد العكسي.");
  }

  const original = await getEntry(originalEntryId);

  if (!original || original.status !== "posted") {
    throw new Error("القيد الأصلي غير موجود أو غير مرحّل.");
  }

  const reversalLines = original.lines.map(line => ({
    accountId: line.account_id,
    debit: Number(line.credit),
    credit: Number(line.debit),
    description: "قيد عكسي"
  }));

  const reversal = await createDraftEntry({
    entryType: original.entry_type,
    operationType: "قيد عكسي",
    entryDate: reversalDate,
    description: "عكس القيد رقم " + original.entry_number,
    lines: reversalLines
  });

  await runSQL(
    `UPDATE journal_entries
     SET correction_of_entry_id = ?,
         correction_reason = ?
     WHERE id = ?`,
    [originalEntryId, reason.trim(), reversal.id]
  );

  return await getEntry(reversal.id);
}

export async function getTrialBalance() {
  getDatabase();

  const result = await querySQL(
    `SELECT
       a.id AS account_id,
       a.name AS account_name,
       a.category AS category,
       COALESCE(SUM(j.debit), 0) AS total_debit,
       COALESCE(SUM(j.credit), 0) AS total_credit
     FROM accounts a
     LEFT JOIN journal_lines j
       ON j.account_id = a.id
       AND j.entry_id IN (
         SELECT id FROM journal_entries
         WHERE status = 'posted'
       )
     WHERE a.is_active = 1
     GROUP BY a.id, a.name, a.category
     ORDER BY a.name`
  );

  const rows = (result.values || []).map(account => ({
    ...account,
    balance: Number(account.total_debit) -
      Number(account.total_credit)
  }));

  const totalDebit = rows.reduce(
    (sum, row) => sum + Number(row.total_debit),
    0
  );

  const totalCredit = rows.reduce(
    (sum, row) => sum + Number(row.total_credit),
    0
  );

  return {
    accounts: rows,
    totalDebit,
    totalCredit,
    balanced: Math.abs(totalDebit - totalCredit) < 0.000001
  };
}
