import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Landmark,
  Loader2,
  Lock,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  EMPTY_BANK_DRAFT,
  maskAccountNumber,
  normalizeAccountNumber,
  normalizeIfscCode,
  validateOwnerBankDetails,
  type BankAccountType,
  type OwnerBankDetails,
  type OwnerBankFormDraft,
} from '../lib/ownerConfig';

interface OwnerBankCardProps {
  bankDetails: OwnerBankDetails | null;
  loading: boolean;
  onSave: (details: OwnerBankDetails) => Promise<void>;
  onDelete: () => Promise<void>;
}

function toDraft(details: OwnerBankDetails | null): OwnerBankFormDraft {
  if (!details) return EMPTY_BANK_DRAFT;
  return {
    accountHolderName: details.accountHolderName,
    bankName: details.bankName,
    accountNumber: details.accountNumber,
    confirmAccountNumber: details.accountNumber,
    ifscCode: details.ifscCode,
    accountType: details.accountType,
    branchName: details.branchName,
    payoutUpiId: details.payoutUpiId,
  };
}

export function OwnerBankCard({
  bankDetails,
  loading,
  onSave,
  onDelete,
}: OwnerBankCardProps) {
  const [editing, setEditing] = useState(!bankDetails);
  const [draft, setDraft] = useState<OwnerBankFormDraft>(() => toDraft(bankDetails));
  const [showAccount, setShowAccount] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft(toDraft(bankDetails));
    if (bankDetails) {
      setEditing(false);
    } else if (!loading) {
      setEditing(true);
    }
  }, [bankDetails, loading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    const check = validateOwnerBankDetails(draft);
    if (!check.valid || !check.normalized) {
      setError(check.error ?? 'Check your bank details and try again.');
      return;
    }

    setSaving(true);
    try {
      await onSave(check.normalized);
      setEditing(false);
      setSavedNotice(true);
      setShowAccount(false);
    } catch {
      setError('Could not save bank details to cloud right now. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setDeleting(true);
    setError(null);
    try {
      await onDelete();
      setConfirmRemove(false);
      setSavedNotice(false);
      setDraft(EMPTY_BANK_DRAFT);
      setEditing(true);
    } catch {
      setError('Could not remove bank details right now.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-amber-400">
            <Landmark className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Your Bank Account & UPI Payout
              </h2>
              <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-700">
                <Lock className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                Owner Only
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Privately encrypted in your owner vault. Customers never see these bank details.
            </p>
          </div>
        </div>

        {bankDetails && !editing && !loading && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDraft(toDraft(bankDetails));
                setError(null);
                setSavedNotice(false);
                setEditing(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit</span>
            </button>
            {!confirmRemove ? (
              <button
                type="button"
                onClick={() => setConfirmRemove(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleRemove()}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
                >
                  {deleting ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : null}
                  <span>Confirm Remove</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRemove(false)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-6 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-slate-400" aria-hidden="true" />
          <span>Loading your private bank payout account…</span>
        </div>
      ) : !editing && bankDetails ? (
        <div className="space-y-3">
          {savedNotice && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Bank account saved securely to your owner vault.</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Account Holder
              </p>
              <p className="mt-1 font-bold text-slate-900">{bankDetails.accountHolderName}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Bank & Branch
              </p>
              <p className="mt-1 font-bold text-slate-900">
                {bankDetails.bankName}
                <span className="ml-1.5 rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                  {bankDetails.accountType}
                </span>
              </p>
              {bankDetails.branchName && (
                <p className="text-[11px] text-slate-500">{bankDetails.branchName}</p>
              )}
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Account Number
              </p>
              <div className="mt-1 flex items-center gap-2">
                <p className="font-mono font-bold text-slate-900 tabular-nums">
                  {showAccount
                    ? bankDetails.accountNumber
                    : maskAccountNumber(bankDetails.accountNumber)}
                </p>
                <button
                  type="button"
                  onClick={() => setShowAccount((prev) => !prev)}
                  className="text-slate-500 hover:text-slate-900 cursor-pointer"
                  aria-label={showAccount ? 'Hide account number' : 'Show account number'}
                >
                  {showAccount ? (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                IFSC Code
              </p>
              <p className="mt-1 font-mono font-bold text-slate-900">
                {bankDetails.ifscCode}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Payout UPI ID
              </p>
              <p className="mt-1 font-mono font-semibold text-slate-800">
                {bankDetails.payoutUpiId || 'Not added'}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Access Level
              </p>
              <p className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Private Creator Account
              </p>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="bank-holder-name"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Account Holder Name *
              </label>
              <input
                id="bank-holder-name"
                type="text"
                value={draft.accountHolderName}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, accountHolderName: e.target.value }))
                }
                placeholder="Full legal name on bank passbook"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="bank-name"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Bank Name *
              </label>
              <input
                id="bank-name"
                type="text"
                value={draft.bankName}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, bankName: e.target.value }))
                }
                placeholder="e.g. State Bank of India, HDFC Bank"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="bank-account-number"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Account Number (9–18 digits) *
              </label>
              <div className="relative">
                <input
                  id="bank-account-number"
                  type={showAccount ? 'text' : 'password'}
                  inputMode="numeric"
                  value={draft.accountNumber}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      accountNumber: normalizeAccountNumber(e.target.value),
                    }))
                  }
                  placeholder="Enter bank account number"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-3 pr-9 py-2 font-mono text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowAccount((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showAccount ? 'Hide account number' : 'Show account number'}
                >
                  {showAccount ? (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="bank-confirm-account-number"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Confirm Account Number *
              </label>
              <input
                id="bank-confirm-account-number"
                type="text"
                inputMode="numeric"
                value={draft.confirmAccountNumber}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    confirmAccountNumber: normalizeAccountNumber(e.target.value),
                  }))
                }
                placeholder="Re-enter bank account number"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="bank-ifsc"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                IFSC Code *
              </label>
              <input
                id="bank-ifsc"
                type="text"
                value={draft.ifscCode}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    ifscCode: normalizeIfscCode(e.target.value),
                  }))
                }
                placeholder="e.g. SBIN0001234"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs uppercase text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1">
                Account Type *
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(['Savings', 'Current'] as BankAccountType[]).map((type) => {
                  const active = draft.accountType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, accountType: type }))
                      }
                      className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="bank-branch"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Branch Name (Optional)
              </label>
              <input
                id="bank-branch"
                type="text"
                value={draft.branchName}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, branchName: e.target.value }))
                }
                placeholder="e.g. Banjara Hills Branch"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="bank-upi"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Payout UPI ID (Optional)
              </label>
              <input
                id="bank-upi"
                type="text"
                inputMode="email"
                value={draft.payoutUpiId}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, payoutUpiId: e.target.value }))
                }
                placeholder="yourname@paytm"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-slate-500">
              Saved only under your verified creator account for settlement records.
            </p>
            <div className="flex items-center gap-2">
              {bankDetails && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(toDraft(bankDetails));
                    setError(null);
                    setEditing(false);
                  }}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>{bankDetails ? 'Update Bank Account' : 'Save Bank Account'}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
