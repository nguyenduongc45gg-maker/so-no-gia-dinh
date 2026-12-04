import React, { useState, useEffect, useMemo } from "react";
import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc, onSnapshot } from "firebase/firestore";
import {
  Wallet,
  PlusCircle,
  History,
  Pencil,
  Trash2,
  Plus,
  X,
  Check,
  Landmark,
  Users,
} from "lucide-react";

const firebaseConfig = {
  apiKey: "AIzaSyAnHepFlvQSAocWqudLj9U3eorxsy-2kFY",
  authDomain: "so-no-gia-dinh-94edc.firebaseapp.com",
  projectId: "so-no-gia-dinh-94edc",
  storageBucket: "so-no-gia-dinh-94edc.firebasestorage.app",
  messagingSenderId: "351793961364",
  appId: "1:351793961364:web:e657a6e82e78c87038d781",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const DEBT_DOC_REF = doc(db, "debt_tracker", "family_main");

const INITIAL_DEBTS = [
  {
    id: "bank-1",
    name: "Ngân hàng",
    group: "bank",
    initialBalance: 200000000,
    rate: 9.8,
    monthlyPrincipal: 1110000,
    monthlyInterest: 1630000,
  },
  {
    id: "rel-bo-me",
    name: "Bố mẹ",
    group: "relative",
    initialBalance: 60000000,
  },
  {
    id: "rel-ba",
    name: "Bà (Chị Dung)",
    group: "relative",
    initialBalance: 100000000,
  },
  {
    id: "rel-chi-hoa",
    name: "Chị Hoa (Phương)",
    group: "relative",
    initialBalance: 115000000,
  },
  {
    id: "rel-bo-thuy",
    name: "Bố Thủy",
    group: "relative",
    initialBalance: 200000000,
  },
  {
    id: "rel-anh-em",
    name: "Anh em nội",
    group: "relative",
    initialBalance: 210000000,
  },
];

const INITIAL_PAYMENTS = [
  {
    id: "p-1",
    debtId: "rel-bo-me",
    date: "2026-08-15",
    label: "2026 · T8",
    principal: 10000000,
    interest: 0,
    note: "Trả đợt T8",
  },
  {
    id: "p-2",
    debtId: "rel-bo-me",
    date: "2026-09-15",
    label: "2026 · T9",
    principal: 10000000,
    interest: 0,
    note: "Trả đợt T9",
  },
  {
    id: "p-3",
    debtId: "rel-bo-me",
    date: "2026-10-15",
    label: "2026 · T10",
    principal: 50000000,
    interest: 0,
    note: "Trả đợt T10",
  },
  {
    id: "p-4",
    debtId: "rel-bo-me",
    date: "2026-11-15",
    label: "2026 · T11",
    principal: 10000000,
    interest: 0,
    note: "Trả đợt T11",
  },
];

const formatVND = (num) => {
  const n = Math.round(Number(num) || 0);
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " đ";
};

const formatInputDots = (val) => {
  const digits = String(val || "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

const parseDots = (str) => Number(String(str || "").replace(/\D/g, "")) || 0;

export default function App() {
  const [activeTab, setActiveTab] = useState("debts");
  const [debts, setDebts] = useState(INITIAL_DEBTS);
  const [payments, setPayments] = useState(INITIAL_PAYMENTS);
  const [syncStatus, setSyncStatus] = useState("loading");

  // Form Trả nợ
  const [selectedDebtId, setSelectedDebtId] = useState("rel-bo-me");
  const [payDate, setPayDate] = useState("2026-12-04");
  const [principalInput, setPrincipalInput] = useState("");
  const [interestInput, setInterestInput] = useState("");
  const [noteInput, setNoteInput] = useState("");

  // Modal sửa giao dịch trong Lịch sử
  const [editingPayment, setEditingPayment] = useState(null);

  // Modal thêm / sửa khoản nợ
  const [debtModal, setDebtModal] = useState(null);

  useEffect(() => {
    const unsub = onSnapshot(
      DEBT_DOC_REF,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data.debts)) setDebts(data.debts);
          if (Array.isArray(data.payments)) setPayments(data.payments);
          setSyncStatus("synced");
        } else {
          setDoc(DEBT_DOC_REF, {
            debts: INITIAL_DEBTS,
            payments: INITIAL_PAYMENTS,
            updatedAt: Date.now(),
          })
            .then(() => setSyncStatus("synced"))
            .catch(() => setSyncStatus("error"));
        }
      },
      () => setSyncStatus("error")
    );
    return () => unsub();
  }, []);

  const persistData = async (nextDebts, nextPayments) => {
    setDebts(nextDebts);
    setPayments(nextPayments);
    setSyncStatus("saving");
    try {
      await setDoc(
        DEBT_DOC_REF,
        { debts: nextDebts, payments: nextPayments, updatedAt: Date.now() },
        { merge: true }
      );
      setSyncStatus("synced");
    } catch {
      setSyncStatus("error");
    }
  };

  const paidByDebt = useMemo(() => {
    const map = {};
    for (const p of payments) {
      map[p.debtId] = (map[p.debtId] || 0) + (Number(p.principal) || 0);
    }
    return map;
  }, [payments]);

  const enrichedDebts = useMemo(() => {
    return debts.map((d) => {
      const paidPrincipal = paidByDebt[d.id] || 0;
      const remaining = Math.max(0, (Number(d.initialBalance) || 0) - paidPrincipal);
      return { ...d, paidPrincipal, remaining };
    });
  }, [debts, paidByDebt]);

  const bankDebts = enrichedDebts.filter((d) => d.group === "bank");
  const relativeDebts = enrichedDebts.filter((d) => d.group === "relative");

  const totalBankRemaining = bankDebts.reduce((s, d) => s + d.remaining, 0);
  const totalRelativeRemaining = relativeDebts.reduce((s, d) => s + d.remaining, 0);
  const totalRemaining = totalBankRemaining + totalRelativeRemaining;

  const handleSelectDebtForPay = (debtId) => {
    setSelectedDebtId(debtId);
    const target = debts.find((d) => d.id === debtId);
    if (target?.group === "bank") {
      setPrincipalInput(formatInputDots(target.monthlyPrincipal || 0));
      setInterestInput(formatInputDots(target.monthlyInterest || 0));
    } else {
      setPrincipalInput("");
      setInterestInput("");
    }
    setActiveTab("pay");
  };

  const handleAddPayment = (e) => {
    e.preventDefault();
    const principal = parseDots(principalInput);
    const interest = parseDots(interestInput);
    if (principal <= 0 && interest <= 0) return;

    const dObj = new Date(payDate || "2026-12-04");
    const monthNum = isNaN(dObj.getTime()) ? 12 : dObj.getMonth() + 1;
    const yearNum = isNaN(dObj.getTime()) ? 2026 : dObj.getFullYear();

    const newItem = {
      id: "p-" + Date.now(),
      debtId: selectedDebtId,
      date: payDate,
      label: `${yearNum} · T${monthNum}`,
      principal,
      interest,
      note: noteInput.trim(),
    };

    persistData(debts, [newItem, ...payments]);
    setPrincipalInput("");
    setInterestInput("");
    setNoteInput("");
    setActiveTab("history");
  };

  const handleSaveEditedPayment = (e) => {
    e.preventDefault();
    if (!editingPayment) return;
    const principal = parseDots(editingPayment.principalStr);
    const interest = parseDots(editingPayment.interestStr);
    const dObj = new Date(editingPayment.date || "2026-12-01");
    const monthNum = isNaN(dObj.getTime()) ? 12 : dObj.getMonth() + 1;
    const yearNum = isNaN(dObj.getTime()) ? 2026 : dObj.getFullYear();

    const updated = payments.map((p) =>
      p.id === editingPayment.id
        ? {
            ...p,
            debtId: editingPayment.debtId,
            date: editingPayment.date,
            label: `${yearNum} · T${monthNum}`,
            principal,
            interest,
            note: editingPayment.note.trim(),
          }
        : p
    );
    persistData(debts, updated);
    setEditingPayment(null);
  };

  const handleDeletePayment = (id) => {
    persistData(
      debts,
      payments.filter((p) => p.id !== id)
    );
    setEditingPayment(null);
  };

  const handleSaveDebtModal = (e) => {
    e.preventDefault();
    if (!debtModal) return;
    const initialBalance = parseDots(debtModal.initialBalanceStr);
    const name = debtModal.name.trim();
    if (!name) return;

    if (debtModal.mode === "add") {
      const created = {
        id: (debtModal.group === "bank" ? "bank-" : "rel-") + Date.now(),
        name,
        group: debtModal.group,
        initialBalance,
        rate: debtModal.group === "bank" ? Number(debtModal.rate) || 0 : undefined,
        monthlyPrincipal:
          debtModal.group === "bank" ? parseDots(debtModal.monthlyPrincipalStr) : undefined,
        monthlyInterest:
          debtModal.group === "bank" ? parseDots(debtModal.monthlyInterestStr) : undefined,
      };
      persistData([...debts, created], payments);
    } else {
      const updated = debts.map((d) =>
        d.id === debtModal.id
          ? {
              ...d,
              name,
              initialBalance,
              ...(d.group === "bank"
                ? {
                    rate: Number(debtModal.rate) || 0,
                    monthlyPrincipal: parseDots(debtModal.monthlyPrincipalStr),
                    monthlyInterest: parseDots(debtModal.monthlyInterestStr),
                  }
                : {}),
            }
          : d
      );
      persistData(updated, payments);
    }
    setDebtModal(null);
  };

  const getDebtName = (id) => debts.find((d) => d.id === id)?.name || "Khoản nợ";
  const isBankSelected = debts.find((d) => d.id === selectedDebtId)?.group === "bank";

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-slate-800 pb-28">
      <div className="max-w-md mx-auto px-4 pt-4">
        {/* Thẻ Header xanh dương tối giản */}
        <div
          className="rounded-3xl p-6 text-white shadow-sm mb-4"
          style={{
            background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
          }}
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-blue-100 font-medium mb-2">
            <span>TỔNG DƯ NỢ CÒN LẠI</span>
            <span className="text-blue-200 normal-case tracking-normal">
              {syncStatus === "saving"
                ? "Đang lưu..."
                : syncStatus === "synced"
                ? "Đã đồng bộ"
                : syncStatus === "error"
                ? "Lỗi kết nối"
                : ""}
            </span>
          </div>
          <div className="text-3xl font-bold tracking-tight">
            {formatVND(totalRemaining)}
          </div>
          <div className="mt-3 pt-3 border-t border-white/15 flex justify-between text-xs text-blue-100">
            <span>Ngân hàng: {formatVND(totalBankRemaining)}</span>
            <span>Người thân: {formatVND(totalRelativeRemaining)}</span>
          </div>
        </div>

        {/* TAB 1: KHOẢN NỢ */}
        {activeTab === "debts" && (
          <div className="space-y-4">
            {/* Nhóm 1: Nợ Ngân hàng */}
            <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 font-semibold text-slate-800">
                  <Landmark className="w-4 h-4 text-blue-600" />
                  <span>Nợ ngân hàng</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDebtModal({
                      mode: "add",
                      group: "bank",
                      name: "",
                      initialBalanceStr: "",
                      rate: "9.8",
                      monthlyPrincipalStr: "",
                      monthlyInterestStr: "",
                    })
                  }
                  className="text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-full flex items-center gap-1 transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm khoản
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {bankDebts.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-2"
                  >
                    <div
                      onClick={() => handleSelectDebtForPay(item.id)}
                      className="cursor-pointer flex-1"
                    >
                      <div className="font-medium text-slate-800">{item.name}</div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        Lãi {item.rate || 0}% · Kỳ{" "}
                        {formatVND(
                          (item.monthlyPrincipal || 0) + (item.monthlyInterest || 0)
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800 text-sm">
                        {formatVND(item.remaining)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDebtModal({
                            mode: "edit",
                            id: item.id,
                            group: "bank",
                            name: item.name,
                            initialBalanceStr: formatInputDots(item.initialBalance),
                            rate: String(item.rate ?? 9.8),
                            monthlyPrincipalStr: formatInputDots(item.monthlyPrincipal),
                            monthlyInterestStr: formatInputDots(item.monthlyInterest),
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg"
                        title="Sửa khoản nợ"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Nhóm 2: Nợ Người thân */}
            <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 font-semibold text-slate-800">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span>Nợ người thân</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDebtModal({
                      mode: "add",
                      group: "relative",
                      name: "",
                      initialBalanceStr: "",
                    })
                  }
                  className="text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-full flex items-center gap-1 transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm người
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {relativeDebts.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-2"
                  >
                    <div
                      onClick={() => handleSelectDebtForPay(item.id)}
                      className="cursor-pointer flex-1"
                    >
                      <div className="font-medium text-slate-800">{item.name}</div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        Đã trả {formatVND(item.paidPrincipal)} /{" "}
                        {formatVND(item.initialBalance)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800 text-sm">
                        {formatVND(item.remaining)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDebtModal({
                            mode: "edit",
                            id: item.id,
                            group: "relative",
                            name: item.name,
                            initialBalanceStr: formatInputDots(item.initialBalance),
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg"
                        title="Sửa số nợ gốc"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TRẢ NỢ */}
        {activeTab === "pay" && (
          <form
            onSubmit={handleAddPayment}
            className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-4"
          >
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                Khoản nợ / Chủ nợ
              </label>
              <select
                value={selectedDebtId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedDebtId(nextId);
                  const d = debts.find((x) => x.id === nextId);
                  if (d?.group === "bank") {
                    setPrincipalInput(formatInputDots(d.monthlyPrincipal || 0));
                    setInterestInput(formatInputDots(d.monthlyInterest || 0));
                  } else {
                    setPrincipalInput("");
                    setInterestInput("");
                  }
                }}
                className="w-full rounded-2xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-blue-500"
              >
                {enrichedDebts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} (Còn {formatVND(d.remaining)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                Ngày trả
              </label>
              <input
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                {isBankSelected ? "Tiền gốc trả (VNĐ)" : "Số tiền trả (VNĐ)"}
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ví dụ: 10.000.000"
                  value={principalInput}
                  onChange={(e) => setPrincipalInput(formatInputDots(e.target.value))}
                  className="w-full rounded-2xl border border-slate-200 px-3.5 py-2.5 pr-12 text-sm font-semibold focus:outline-none focus:border-blue-500"
                />
                <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-medium">
                  đ
                </span>
              </div>
            </div>

            {isBankSelected && (
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                  Tiền lãi ngân hàng (VNĐ)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Ví dụ: 1.630.000"
                    value={interestInput}
                    onChange={(e) => setInterestInput(formatInputDots(e.target.value))}
                    className="w-full rounded-2xl border border-slate-200 px-3.5 py-2.5 pr-12 text-sm font-semibold focus:outline-none focus:border-blue-500"
                  />
                  <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-medium">
                    đ
                  </span>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                Ghi chú
              </label>
              <input
                type="text"
                placeholder="Ví dụ: Chuyển khoản đợt T12"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 text-sm transition shadow-sm"
            >
              Lưu khoản trả nợ
            </button>
          </form>
        )}

        {/* TAB 3: LỊCH SỬ */}
        {activeTab === "history" && (
          <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100">
            <div className="font-semibold text-slate-800 mb-3">Lịch sử trả nợ</div>
            {payments.length === 0 ? (
              <div className="text-center text-sm text-slate-400 py-8">
                Chưa có giao dịch trả nợ nào.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-800 truncate">
                          {getDebtName(p.debtId)}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 shrink-0">
                          {p.label || p.date}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">
                        {p.interest > 0
                          ? `Gốc ${formatVND(p.principal)} + Lãi ${formatVND(p.interest)}`
                          : `Trả gốc ${formatVND(p.principal)}`}
                        {p.note ? ` · ${p.note}` : ""}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-semibold text-emerald-600 text-sm">
                        -{formatVND((p.principal || 0) + (p.interest || 0))}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingPayment({
                            id: p.id,
                            debtId: p.debtId,
                            date: p.date || "2026-11-01",
                            principalStr: formatInputDots(p.principal),
                            interestStr: formatInputDots(p.interest),
                            note: p.note || "",
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg"
                        title="Chỉnh sửa giao dịch"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Chỉnh sửa giao dịch trong Lịch sử */}
      {editingPayment && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditedPayment}
            className="bg-white rounded-3xl p-5 w-full max-w-md space-y-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-800">Chỉnh sửa giao dịch</h3>
              <button
                type="button"
                onClick={() => setEditingPayment(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Khoản nợ</label>
              <select
                value={editingPayment.debtId}
                onChange={(e) =>
                  setEditingPayment({ ...editingPayment, debtId: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                {debts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Ngày trả</label>
              <input
                type="date"
                value={editingPayment.date}
                onChange={(e) =>
                  setEditingPayment({ ...editingPayment, date: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Tiền gốc (VNĐ)</label>
              <input
                type="text"
                inputMode="numeric"
                value={editingPayment.principalStr}
                onChange={(e) =>
                  setEditingPayment({
                    ...editingPayment,
                    principalStr: formatInputDots(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Tiền lãi (VNĐ)</label>
              <input
                type="text"
                inputMode="numeric"
                value={editingPayment.interestStr}
                onChange={(e) =>
                  setEditingPayment({
                    ...editingPayment,
                    interestStr: formatInputDots(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Ghi chú</label>
              <input
                type="text"
                value={editingPayment.note}
                onChange={(e) =>
                  setEditingPayment({ ...editingPayment, note: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-center justify-between pt-2 gap-2">
              <button
                type="button"
                onClick={() => handleDeletePayment(editingPayment.id)}
                className="px-3.5 py-2.5 rounded-xl text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 flex items-center gap-1"
              >
                <Trash2 className="w-4 h-4" /> Xóa
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 flex items-center justify-center gap-1"
              >
                <Check className="w-4 h-4" /> Lưu thay đổi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Thêm / Sửa khoản nợ */}
      {debtModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDebtModal}
            className="bg-white rounded-3xl p-5 w-full max-w-md space-y-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-800">
                {debtModal.mode === "add" ? "Thêm khoản nợ" : "Sửa khoản nợ"}
              </h3>
              <button
                type="button"
                onClick={() => setDebtModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Tên khoản / Chủ nợ</label>
              <input
                type="text"
                required
                value={debtModal.name}
                onChange={(e) => setDebtModal({ ...debtModal, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Số nợ gốc ban đầu (VNĐ)</label>
              <input
                type="text"
                inputMode="numeric"
                value={debtModal.initialBalanceStr}
                onChange={(e) =>
                  setDebtModal({
                    ...debtModal,
                    initialBalanceStr: formatInputDots(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
              />
            </div>

            {debtModal.group === "bank" && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Gốc / tháng</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={debtModal.monthlyPrincipalStr || ""}
                      onChange={(e) =>
                        setDebtModal({
                          ...debtModal,
                          monthlyPrincipalStr: formatInputDots(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Lãi / tháng</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={debtModal.monthlyInterestStr || ""}
                      onChange={(e) =>
                        setDebtModal({
                          ...debtModal,
                          monthlyInterestStr: formatInputDots(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Lãi suất (%/năm)</label>
                  <input
                    type="text"
                    value={debtModal.rate || ""}
                    onChange={(e) => setDebtModal({ ...debtModal, rate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700"
            >
              Xác nhận
            </button>
          </form>
        </div>
      )}

      {/* Thanh điều hướng viên thuốc nổi 3 tab */}
      <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-sm bg-white/95 backdrop-blur rounded-full shadow-lg border border-slate-100 p-1.5 grid grid-cols-3 gap-1">
        <button
          type="button"
          onClick={() => setActiveTab("debts")}
          className={`flex flex-col items-center justify-center py-2 rounded-full text-xs font-medium transition ${
            activeTab === "debts"
              ? "bg-blue-50 text-blue-600"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <Wallet className="w-4 h-4 mb-0.5" />
          <span>Khoản nợ</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("pay")}
          className={`flex flex-col items-center justify-center py-2 rounded-full text-xs font-medium transition ${
            activeTab === "pay"
              ? "bg-blue-50 text-blue-600"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <PlusCircle className="w-4 h-4 mb-0.5" />
          <span>Trả nợ</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={`flex flex-col items-center justify-center py-2 rounded-full text-xs font-medium transition ${
            activeTab === "history"
              ? "bg-blue-50 text-blue-600"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <History className="w-4 h-4 mb-0.5" />
          <span>Lịch sử</span>
        </button>
      </nav>
    </div>
  );
}
