/* ==========================================================================
   SpendWise – Smart Spending Assistant
   Pure Vanilla JS + Chart.js + LocalStorage
   ========================================================================== */

(() => {
  "use strict";

  const STORAGE_KEY = "spendwise_data_v1";

  const EXPENSE_CATEGORIES = [
    "Food",
    "Shopping",
    "Transport",
    "Education",
    "Entertainment",
    "Healthcare",
    "Bills",
    "Travel",
    "Others"
  ];

  const INCOME_CATEGORIES = [
    "Salary",
    "Freelancing",
    "Business",
    "Allowance",
    "Other Income"
  ];

  const DEFAULT_OPTIONAL_CATEGORIES = ["Shopping", "Entertainment", "Travel"];

  const CURRENCIES = {
    INR: { symbol: "₹", locale: "en-IN" },
    USD: { symbol: "$", locale: "en-US" },
    EUR: { symbol: "€", locale: "en-IE" },
    GBP: { symbol: "£", locale: "en-GB" },
    JPY: { symbol: "¥", locale: "ja-JP" },
    AUD: { symbol: "A$", locale: "en-AU" },
    CAD: { symbol: "C$", locale: "en-CA" }
  };

  const VIEW_META = {
    dashboard: {
      title: "Dashboard",
      subtitle: "Your personal financial command center"
    },
    transactions: {
      title: "Transactions",
      subtitle: "Track, search, filter, and manage every rupee"
    },
    budgets: {
      title: "Smart Budgets",
      subtitle: "Control monthly limits and avoid overspending"
    },
    insights: {
      title: "Spending Insights",
      subtitle: "Intelligent analysis powered by your real transactions"
    },
    goals: {
      title: "Savings Goals",
      subtitle: "Set meaningful targets and track your milestones"
    },
    reports: {
      title: "Reports & Analytics",
      subtitle: "Periodic breakdowns and CSV exports"
    },
    settings: {
      title: "Settings",
      subtitle: "Preferences, backups, and data controls"
    }
  };

  // --------------------------------------------------------------------------
  // State Management
  // --------------------------------------------------------------------------

  function getDefaultState() {
    return {
      transactions: [],
      monthlyBudget: 0,
      categoryBudgets: {},
      optionalCategories: [...DEFAULT_OPTIONAL_CATEGORIES],
      goals: [],
      settings: {
        currency: "INR",
        theme: "light"
      }
    };
  }

  let state = loadState();
  let activeView = "dashboard";
  let activeMonth = getCurrentMonthStr();
  let confirmCallback = null;

  const charts = {
    incomeExpense: null,
    spendingTrend: null,
    categoryExpense: null,
    savingsOverview: null,
    reportComparison: null
  };

  function loadState() {
    const defaults = getDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return defaults;

      return {
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        monthlyBudget:
          typeof parsed.monthlyBudget === "number" && parsed.monthlyBudget >= 0
            ? parsed.monthlyBudget
            : 0,
        categoryBudgets:
          parsed.categoryBudgets && typeof parsed.categoryBudgets === "object"
            ? parsed.categoryBudgets
            : {},
        optionalCategories: Array.isArray(parsed.optionalCategories)
          ? parsed.optionalCategories.filter((c) => EXPENSE_CATEGORIES.includes(c))
          : [...DEFAULT_OPTIONAL_CATEGORIES],
        goals: Array.isArray(parsed.goals) ? parsed.goals : [],
        settings: {
          currency:
            parsed.settings && CURRENCIES[parsed.settings.currency]
              ? parsed.settings.currency
              : "INR",
          theme:
            parsed.settings && parsed.settings.theme === "dark" ? "dark" : "light"
        }
      };
    } catch (err) {
      console.error("Failed to parse saved SpendWise data:", err);
      return defaults;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error("Failed to save state to LocalStorage:", err);
      showToast("Unable to save changes to browser storage.", "error");
    }
  }

  // --------------------------------------------------------------------------
  // Date & Formatting Helpers
  // --------------------------------------------------------------------------

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function getTodayStr() {
    const now = new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  }

  function getCurrentMonthStr() {
    const now = new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
  }

  function getPreviousMonthStr(monthStr) {
    const [y, m] = monthStr.split("-").map(Number);
    const d = new Date(y, m - 2, 1);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  }

  function getLastNMonths(endMonthStr, count) {
    const [y, m] = endMonthStr.split("-").map(Number);
    const result = [];
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(y, m - 1 - i, 1);
      result.push(`${d.getFullYear()}-${pad2(d.getMonth() + 1)}`);
    }
    return result;
  }

  function formatMonthLabel(monthStr) {
    const [y, m] = monthStr.split("-").map(Number);
    const d = new Date(y, m - 1, 1);
    return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  }

  function formatDateDisplay(dateStr) {
    if (!dateStr) return "";
    const [y, m, d] = dateStr.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("en-US", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

  function getDaysInMonth(monthStr) {
    const [y, m] = monthStr.split("-").map(Number);
    return new Date(y, m, 0).getDate();
  }

  function getCurrencyConfig() {
    return CURRENCIES[state.settings.currency] || CURRENCIES.INR;
  }

  function formatCurrency(amount) {
    const cfg = getCurrencyConfig();
    const num = Number(amount) || 0;
    const isNeg = num < 0;
    const abs = Math.abs(num);
    const hasFraction = Math.abs(abs - Math.round(abs)) > 0.001;
    const formatted = abs.toLocaleString(cfg.locale, {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: 2
    });
    return `${isNeg ? "-" : ""}${cfg.symbol}${formatted}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function generateId(prefix = "id") {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return `${prefix}_${window.crypto.randomUUID()}`;
    }
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function updateCurrencySymbols() {
    const symbol = getCurrencyConfig().symbol;
    document.querySelectorAll(".currency-code").forEach((el) => {
      el.textContent = symbol;
    });
  }

  // --------------------------------------------------------------------------
  // Theme & Toast & Modals
  // --------------------------------------------------------------------------

  function applyTheme(theme) {
    const valid = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", valid);
    state.settings.theme = valid;
    const themeSelect = document.getElementById("themeSelect");
    if (themeSelect) themeSelect.value = valid;
  }

  function showToast(message, type = "success") {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(20px)";
      toast.style.transition = "all 0.2s ease";
      setTimeout(() => toast.remove(), 220);
    }, 3200);
  }

  function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.remove("hidden");
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.add("hidden");
  }

  function openConfirmDialog({ title, message, okLabel = "Confirm", onConfirm }) {
    document.getElementById("confirmTitle").textContent = title;
    document.getElementById("confirmMessage").textContent = message;
    document.getElementById("confirmOkBtn").textContent = okLabel;
    confirmCallback = onConfirm;
    openModal("confirmModal");
  }

  // --------------------------------------------------------------------------
  // Navigation
  // --------------------------------------------------------------------------

  function switchView(viewName) {
    if (!VIEW_META[viewName]) viewName = "dashboard";
    activeView = viewName;

    document.querySelectorAll(".view").forEach((el) => {
      el.classList.toggle("active", el.id === `view-${viewName}`);
    });

    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });

    document.getElementById("pageTitle").textContent = VIEW_META[viewName].title;
    document.getElementById("pageSubtitle").textContent = VIEW_META[viewName].subtitle;

    closeMobileSidebar();
    renderCurrentView();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openMobileSidebar() {
    document.getElementById("sidebar").classList.add("open");
    document.getElementById("sidebarOverlay").classList.add("open");
  }

  function closeMobileSidebar() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebarOverlay").classList.remove("open");
  }

  // --------------------------------------------------------------------------
  // Core Financial Calculations
  // --------------------------------------------------------------------------

  function getMonthTransactions(monthStr) {
    return state.transactions.filter((tx) => tx.date && tx.date.startsWith(monthStr));
  }

  function sumByType(txList, type) {
    return txList
      .filter((tx) => tx.type === type)
      .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  }

  function getCategoryTotals(txList, type = "expense") {
    const totals = {};
    txList
      .filter((tx) => tx.type === type)
      .forEach((tx) => {
        totals[tx.category] = (totals[tx.category] || 0) + Number(tx.amount || 0);
      });
    return totals;
  }

  function calculatePctChange(current, previous) {
    if (previous === 0 && current === 0) return { label: "0% vs last mo", cls: "neutral" };
    if (previous === 0) return { label: "New this mo", cls: "neutral" };
    const pct = ((current - previous) / previous) * 100;
    const sign = pct > 0 ? "+" : "";
    return {
      label: `${sign}${pct.toFixed(1)}% vs last mo`,
      pct,
      cls: pct > 0 ? "up" : pct < 0 ? "down" : "neutral"
    };
  }

  function getBudgetStatus(spent, limit) {
    if (!limit || limit <= 0) {
      return { color: "neutral", pct: 0, label: "Not Set" };
    }
    const pct = (spent / limit) * 100;
    if (pct > 100) {
      return { color: "red", pct, label: "Exceeded" };
    }
    if (pct >= 80) {
      return { color: "orange", pct, label: "Approaching Limit" };
    }
    return { color: "green", pct, label: "Within Budget" };
  }

  // --------------------------------------------------------------------------
  // Render All / Active View
  // --------------------------------------------------------------------------

  function renderAll() {
    updateCurrencySymbols();
    renderDashboard();
    renderTransactionsView();
    renderBudgetsView();
    renderInsightsView();
    renderGoalsView();
    renderReportsView();
    renderSettingsView();
  }

  function renderCurrentView() {
    switch (activeView) {
      case "dashboard":
        renderDashboard();
        break;
      case "transactions":
        renderTransactionsView();
        break;
      case "budgets":
        renderBudgetsView();
        break;
      case "insights":
        renderInsightsView();
        break;
      case "goals":
        renderGoalsView();
        break;
      case "reports":
        renderReportsView();
        break;
      case "settings":
        renderSettingsView();
        break;
    }
  }

  // --------------------------------------------------------------------------
  // 1. Dashboard Rendering & Charts
  // --------------------------------------------------------------------------

  function renderDashboard() {
    const isBrandNew =
      state.transactions.length === 0 &&
      state.goals.length === 0 &&
      state.monthlyBudget === 0;

    document.getElementById("dashboardEmptyState").classList.toggle("hidden", !isBrandNew);

    const allIncome = sumByType(state.transactions, "income");
    const allExpenses = sumByType(state.transactions, "expense");
    const totalBalance = allIncome - allExpenses;

    const curTx = getMonthTransactions(activeMonth);
    const prevMonth = getPreviousMonthStr(activeMonth);
    const prevTx = getMonthTransactions(prevMonth);

    const curIncome = sumByType(curTx, "income");
    const curExpenses = sumByType(curTx, "expense");
    const curSavings = curIncome - curExpenses;

    const prevIncome = sumByType(prevTx, "income");
    const prevExpenses = sumByType(prevTx, "expense");
    const prevSavings = prevIncome - prevExpenses;

    // KPI values
    document.getElementById("kpiBalance").textContent = formatCurrency(totalBalance);
    const balTrendEl = document.getElementById("kpiBalanceTrend");
    balTrendEl.textContent =
      curSavings >= 0
        ? `+${formatCurrency(curSavings)} this mo`
        : `${formatCurrency(curSavings)} this mo`;
    balTrendEl.className = `trend-badge ${curSavings > 0 ? "up" : curSavings < 0 ? "down" : "neutral"}`;

    document.getElementById("kpiIncome").textContent = formatCurrency(curIncome);
    const incDiff = calculatePctChange(curIncome, prevIncome);
    const incTrendEl = document.getElementById("kpiIncomeTrend");
    incTrendEl.textContent = incDiff.label;
    incTrendEl.className = `trend-badge ${incDiff.cls}`;

    document.getElementById("kpiExpenses").textContent = formatCurrency(curExpenses);
    const expDiff = calculatePctChange(curExpenses, prevExpenses);
    const expTrendEl = document.getElementById("kpiExpensesTrend");
    expTrendEl.textContent = expDiff.label;
    // For expenses, lower is positive ("up" green) and higher is warning ("down" red)
    const expBadgeCls =
      expDiff.pct > 0 ? "down" : expDiff.pct < 0 ? "up" : "neutral";
    expTrendEl.className = `trend-badge ${expBadgeCls}`;

    // Remaining Budget KPI
    const budgetValEl = document.getElementById("kpiBudgetRemaining");
    const budgetDescEl = document.getElementById("kpiBudgetDesc");
    const budgetTrendEl = document.getElementById("kpiBudgetTrend");
    const bannerEl = document.getElementById("dashboardBudgetBanner");

    if (state.monthlyBudget > 0) {
      const remaining = state.monthlyBudget - curExpenses;
      const status = getBudgetStatus(curExpenses, state.monthlyBudget);
      budgetValEl.textContent = formatCurrency(remaining);
      budgetDescEl.textContent = `Of ${formatCurrency(state.monthlyBudget)} limit`;
      budgetTrendEl.textContent = `${status.pct.toFixed(0)}% used`;
      budgetTrendEl.className = `trend-badge ${
        status.color === "green" ? "up" : status.color === "orange" ? "warn" : "down"
      }`;

      bannerEl.classList.remove("hidden", "green", "orange", "red");
      bannerEl.classList.add(status.color);
      if (status.color === "red") {
        bannerEl.innerHTML = `<span><strong>Budget Exceeded:</strong> You have exceeded your ${formatMonthLabel(
          activeMonth
        )} budget by ${formatCurrency(Math.abs(remaining))}.</span><button class="btn btn-sm btn-outline" type="button" data-goto="budgets">Review Budgets</button>`;
      } else if (status.color === "orange") {
        bannerEl.innerHTML = `<span><strong>Approaching Budget Limit:</strong> You have used ${status.pct.toFixed(
          1
        )}% of your ${formatMonthLabel(activeMonth)} budget (${formatCurrency(remaining)} left).</span><button class="btn btn-sm btn-outline" type="button" data-goto="budgets">View Budgets</button>`;
      } else {
        bannerEl.innerHTML = `<span><strong>On Track:</strong> You are within your ${formatMonthLabel(
          activeMonth
        )} budget with ${formatCurrency(remaining)} remaining.</span><button class="btn btn-sm btn-outline" type="button" data-goto="budgets">Manage</button>`;
      }
    } else {
      budgetValEl.textContent = "Not Set";
      budgetDescEl.textContent = "Set a limit in Budgets";
      budgetTrendEl.textContent = "0% used";
      budgetTrendEl.className = "trend-badge neutral";
      bannerEl.classList.add("hidden");
    }

    // Savings KPI
    document.getElementById("kpiSavings").textContent = formatCurrency(curSavings);
    const savTrendEl = document.getElementById("kpiSavingsTrend");
    if (curIncome > 0) {
      const rate = (curSavings / curIncome) * 100;
      savTrendEl.textContent = `${rate.toFixed(1)}% rate`;
      savTrendEl.className = `trend-badge ${rate >= 20 ? "up" : rate >= 0 ? "warn" : "down"}`;
    } else if (prevSavings !== 0) {
      savTrendEl.textContent = `Prev: ${formatCurrency(prevSavings)}`;
      savTrendEl.className = "trend-badge neutral";
    } else {
      savTrendEl.textContent = "—";
      savTrendEl.className = "trend-badge neutral";
    }

    renderRecentTransactions();
    renderDashboardInsightsPreview();
    renderDashboardCharts();
  }

  function renderRecentTransactions() {
    const container = document.getElementById("recentTransactionsList");
    const sorted = [...state.transactions]
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0))
      .slice(0, 5);

    if (sorted.length === 0) {
      container.innerHTML = `<div class="empty-state" style="padding:24px 12px;"><p>No transactions recorded yet. Click "Quick Add" to log your first entry.</p></div>`;
      return;
    }

    container.innerHTML = sorted
      .map((tx) => {
        const sign = tx.type === "income" ? "+" : "-";
        const amtCls = tx.type === "income" ? "text-emerald" : "text-rose";
        const initial = escapeHtml((tx.category || "?")[0].toUpperCase());
        return `
          <div class="recent-item">
            <div class="recent-left">
              <div class="cat-dot ${tx.type}">${initial}</div>
              <div style="min-width:0;">
                <div class="recent-title">${escapeHtml(tx.description)}</div>
                <div class="recent-sub">${escapeHtml(tx.category)} · ${formatDateDisplay(tx.date)} · ${escapeHtml(tx.paymentMethod)}</div>
              </div>
            </div>
            <div class="recent-amt ${amtCls}">${sign}${formatCurrency(tx.amount)}</div>
          </div>
        `;
      })
      .join("");
  }

  function renderDashboardInsightsPreview() {
    const container = document.getElementById("dashboardInsightsList");
    const analysis = computeInsightsData(activeMonth);
    if (!analysis.hasEnoughData) {
      container.innerHTML = `<div class="empty-state" style="padding:24px 12px;"><p>Add expense transactions to see automated spending highlights here.</p></div>`;
      return;
    }

    const topItems = analysis.suggestions.slice(0, 3);
    container.innerHTML = topItems
      .map(
        (s) => `
        <div class="suggestion-item ${s.level}">
          <div class="suggestion-icon">${s.icon}</div>
          <div class="suggestion-text">
            <strong>${escapeHtml(s.title)}</strong>
            <p>${escapeHtml(s.detail)}</p>
          </div>
        </div>
      `
      )
      .join("");
  }

  function getChartColors() {
    const dark = state.settings.theme === "dark";
    return {
      text: dark ? "#cbd5e1" : "#475569",
      grid: dark ? "rgba(148, 163, 184, 0.12)" : "rgba(15, 23, 42, 0.08)",
      emerald: "#10b981",
      emeraldSoft: "rgba(16, 185, 129, 0.18)",
      rose: "#ef4444",
      roseSoft: "rgba(239, 68, 68, 0.16)",
      palette: [
        "#10b981",
        "#0ea5e9",
        "#f59e0b",
        "#8b5cf6",
        "#ef4444",
        "#14b8a6",
        "#ec4899",
        "#6366f1",
        "#64748b"
      ]
    };
  }

  function destroyChart(key) {
    if (charts[key]) {
      charts[key].destroy();
      charts[key] = null;
    }
  }

  function renderDashboardCharts() {
    if (typeof window.Chart === "undefined") return;
    const colors = getChartColors();
    const months = getLastNMonths(activeMonth, 6);
    const labels6 = months.map(formatMonthLabel);

    const incomeSeries = months.map((m) => sumByType(getMonthTransactions(m), "income"));
    const expenseSeries = months.map((m) => sumByType(getMonthTransactions(m), "expense"));
    const savingsSeries = months.map((_, idx) => incomeSeries[idx] - expenseSeries[idx]);

    // 1. Income vs Expenses Chart
    const hasAnyFlow =
      incomeSeries.some((v) => v > 0) || expenseSeries.some((v) => v > 0);
    document.getElementById("incomeExpenseEmpty").classList.toggle("hidden", hasAnyFlow);
    destroyChart("incomeExpense");
    if (hasAnyFlow) {
      charts.incomeExpense = new Chart(document.getElementById("incomeExpenseChart"), {
        type: "bar",
        data: {
          labels: labels6,
          datasets: [
            {
              label: "Income",
              data: incomeSeries,
              backgroundColor: colors.emerald,
              borderRadius: 6
            },
            {
              label: "Expenses",
              data: expenseSeries,
              backgroundColor: colors.rose,
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { color: colors.text } },
            tooltip: {
              callbacks: {
                label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}`
              }
            }
          },
          scales: {
            x: { ticks: { color: colors.text }, grid: { display: false } },
            y: {
              ticks: {
                color: colors.text,
                callback: (v) => formatCurrency(v)
              },
              grid: { color: colors.grid }
            }
          }
        }
      });
    }

    // 2. Monthly Spending Trends (Daily Expenses in activeMonth)
    const daysCount = getDaysInMonth(activeMonth);
    const dailyExpenses = Array(daysCount).fill(0);
    const curMonthExpenses = getMonthTransactions(activeMonth).filter(
      (tx) => tx.type === "expense"
    );
    curMonthExpenses.forEach((tx) => {
      const day = Number(tx.date.split("-")[2]);
      if (day >= 1 && day <= daysCount) {
        dailyExpenses[day - 1] += Number(tx.amount || 0);
      }
    });

    const hasMonthlyTrend = curMonthExpenses.length > 0;
    document.getElementById("spendingTrendEmpty").classList.toggle("hidden", hasMonthlyTrend);
    destroyChart("spendingTrend");
    if (hasMonthlyTrend) {
      charts.spendingTrend = new Chart(document.getElementById("spendingTrendChart"), {
        type: "line",
        data: {
          labels: Array.from({ length: daysCount }, (_, i) => `${i + 1}`),
          datasets: [
            {
              label: "Daily Spending",
              data: dailyExpenses,
              borderColor: colors.emerald,
              backgroundColor: colors.emeraldSoft,
              fill: true,
              tension: 0.32,
              pointRadius: 3,
              pointHoverRadius: 5
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                title: (items) => `Day ${items[0].label} (${formatMonthLabel(activeMonth)})`,
                label: (ctx) => `Spent: ${formatCurrency(ctx.parsed.y)}`
              }
            }
          },
          scales: {
            x: { ticks: { color: colors.text, maxTicksLimit: 10 }, grid: { display: false } },
            y: {
              beginAtZero: true,
              ticks: { color: colors.text, callback: (v) => formatCurrency(v) },
              grid: { color: colors.grid }
            }
          }
        }
      });
    }

    // 3. Category-wise Expenses (Doughnut)
    const catTotals = getCategoryTotals(curMonthExpenses, "expense");
    const catEntries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
    document
      .getElementById("categoryExpenseEmpty")
      .classList.toggle("hidden", catEntries.length > 0);
    destroyChart("categoryExpense");
    if (catEntries.length > 0) {
      charts.categoryExpense = new Chart(document.getElementById("categoryExpenseChart"), {
        type: "doughnut",
        data: {
          labels: catEntries.map((e) => e[0]),
          datasets: [
            {
              data: catEntries.map((e) => e[1]),
              backgroundColor: catEntries.map(
                (_, i) => colors.palette[i % colors.palette.length]
              ),
              borderWidth: 2,
              borderColor: state.settings.theme === "dark" ? "#111827" : "#ffffff"
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "62%",
          plugins: {
            legend: {
              position: window.innerWidth <= 640 ? "bottom" : "right",
              labels: { color: colors.text, boxWidth: 12, padding: 12 }
            },
            tooltip: {
              callbacks: {
                label: (ctx) => `${ctx.label}: ${formatCurrency(ctx.parsed)}`
              }
            }
          }
        }
      });
    }

    // 4. Savings Overview
    const hasSavingsFlow = savingsSeries.some((v) => v !== 0);
    const hasGoals = state.goals.length > 0;
    const showSavingsChart = hasSavingsFlow || hasGoals;
    document.getElementById("savingsOverviewEmpty").classList.toggle("hidden", showSavingsChart);
    destroyChart("savingsOverview");
    if (showSavingsChart) {
      if (hasSavingsFlow) {
        charts.savingsOverview = new Chart(document.getElementById("savingsOverviewChart"), {
          type: "bar",
          data: {
            labels: labels6,
            datasets: [
              {
                label: "Net Monthly Savings",
                data: savingsSeries,
                backgroundColor: savingsSeries.map((v) =>
                  v >= 0 ? colors.emerald : colors.rose
                ),
                borderRadius: 6
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: (ctx) => `Net Savings: ${formatCurrency(ctx.parsed.y)}`
                }
              }
            },
            scales: {
              x: { ticks: { color: colors.text }, grid: { display: false } },
              y: {
                ticks: { color: colors.text, callback: (v) => formatCurrency(v) },
                grid: { color: colors.grid }
              }
            }
          }
        });
      } else {
        // Show Savings Goals breakdown if no transactions yet
        charts.savingsOverview = new Chart(document.getElementById("savingsOverviewChart"), {
          type: "bar",
          data: {
            labels: state.goals.map((g) => g.name),
            datasets: [
              {
                label: "Saved",
                data: state.goals.map((g) => g.saved),
                backgroundColor: colors.emerald,
                borderRadius: 6
              },
              {
                label: "Remaining",
                data: state.goals.map((g) => Math.max(0, g.target - g.saved)),
                backgroundColor: colors.grid,
                borderRadius: 6
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { labels: { color: colors.text } }
            },
            scales: {
              x: { stacked: true, ticks: { color: colors.text }, grid: { display: false } },
              y: {
                stacked: true,
                ticks: { color: colors.text, callback: (v) => formatCurrency(v) },
                grid: { color: colors.grid }
              }
            }
          }
        });
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2. Transaction Management
  // --------------------------------------------------------------------------

  function populateFilterCategories() {
    const select = document.getElementById("txFilterCategory");
    const currentVal = select.value;
    const allCats = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
    select.innerHTML =
      `<option value="all">All Categories</option>` +
      allCats.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    if (allCats.includes(currentVal)) select.value = currentVal;
  }

  function getFilteredTransactions() {
    const query = document.getElementById("txSearchInput").value.trim().toLowerCase();
    const typeFilter = document.getElementById("txFilterType").value;
    const catFilter = document.getElementById("txFilterCategory").value;
    const fromDate = document.getElementById("txFilterDateFrom").value;
    const toDate = document.getElementById("txFilterDateTo").value;
    const sortBy = document.getElementById("txSortBy").value;

    const filtered = state.transactions.filter((tx) => {
      if (typeFilter !== "all" && tx.type !== typeFilter) return false;
      if (catFilter !== "all" && tx.category !== catFilter) return false;
      if (fromDate && tx.date < fromDate) return false;
      if (toDate && tx.date > toDate) return false;
      if (query) {
        const hay = `${tx.description} ${tx.category} ${tx.paymentMethod}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      switch (sortBy) {
        case "date-asc":
          return a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0);
        case "amount-desc":
          return Number(b.amount) - Number(a.amount);
        case "amount-asc":
          return Number(a.amount) - Number(b.amount);
        case "date-desc":
        default:
          return b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0);
      }
    });

    return filtered;
  }

  function renderTransactionsView() {
    populateFilterCategories();
    const list = getFilteredTransactions();

    const fIncome = sumByType(list, "income");
    const fExpenses = sumByType(list, "expense");

    document.getElementById("txFilteredCount").textContent = String(list.length);
    document.getElementById("txFilteredIncome").textContent = formatCurrency(fIncome);
    document.getElementById("txFilteredExpenses").textContent = formatCurrency(fExpenses);

    const tbody = document.getElementById("txTableBody");
    const emptyEl = document.getElementById("txEmptyState");
    const tableWrap = document.getElementById("txTableContainer");

    if (list.length === 0) {
      tbody.innerHTML = "";
      tableWrap.classList.add("hidden");
      emptyEl.classList.remove("hidden");
      return;
    }

    tableWrap.classList.remove("hidden");
    emptyEl.classList.add("hidden");

    tbody.innerHTML = list
      .map((tx) => {
        const sign = tx.type === "income" ? "+" : "-";
        const amtCls = tx.type === "income" ? "text-emerald" : "text-rose";
        const typeLabel = tx.type === "income" ? "Income" : "Expense";
        return `
          <tr>
            <td>${formatDateDisplay(tx.date)}</td>
            <td><strong>${escapeHtml(tx.description)}</strong></td>
            <td><span class="badge badge-cat">${escapeHtml(tx.category)}</span></td>
            <td>${escapeHtml(tx.paymentMethod)}</td>
            <td><span class="badge badge-${tx.type}">${typeLabel}</span></td>
            <td class="text-right ${amtCls}"><strong>${sign}${formatCurrency(tx.amount)}</strong></td>
            <td class="text-right">
              <div class="row-actions">
                <button class="icon-btn" type="button" data-edit-tx="${tx.id}" title="Edit transaction" aria-label="Edit transaction">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                </button>
                <button class="icon-btn danger" type="button" data-delete-tx="${tx.id}" title="Delete transaction" aria-label="Delete transaction">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function setModalTxType(type, selectedCategory = "") {
    document.querySelectorAll(".type-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.txType === type);
    });
    const cats = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const catSelect = document.getElementById("txCategory");
    catSelect.innerHTML = cats
      .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
      .join("");
    if (selectedCategory && cats.includes(selectedCategory)) {
      catSelect.value = selectedCategory;
    }
  }

  function clearTxErrors() {
    ["txAmountError", "txDateError", "txCategoryError", "txDescriptionError"].forEach(
      (id) => {
        document.getElementById(id).textContent = "";
      }
    );
  }

  function openTransactionModal(tx = null) {
    clearTxErrors();
    const form = document.getElementById("transactionForm");
    form.reset();

    if (tx) {
      document.getElementById("txModalTitle").textContent = "Edit Transaction";
      document.getElementById("txEditId").value = tx.id;
      setModalTxType(tx.type, tx.category);
      document.getElementById("txAmount").value = tx.amount;
      document.getElementById("txDate").value = tx.date;
      document.getElementById("txPaymentMethod").value = tx.paymentMethod;
      document.getElementById("txDescription").value = tx.description;
    } else {
      document.getElementById("txModalTitle").textContent = "Add Transaction";
      document.getElementById("txEditId").value = "";
      setModalTxType("expense");
      document.getElementById("txDate").value = getTodayStr();
    }

    openModal("transactionModal");
  }

  function handleTransactionSubmit(e) {
    e.preventDefault();
    if (document.getElementById("transactionModal").classList.contains("hidden")) {
      return;
    }
    clearTxErrors();

    const editId = document.getElementById("txEditId").value;
    const activeTypeBtn = document.querySelector(".type-btn.active");
    const type = activeTypeBtn ? activeTypeBtn.dataset.txType : "expense";
    const amountRaw = document.getElementById("txAmount").value;
    const amount = Number(amountRaw);
    const date = document.getElementById("txDate").value;
    const category = document.getElementById("txCategory").value;
    const paymentMethod = document.getElementById("txPaymentMethod").value;
    const description = document.getElementById("txDescription").value.trim();

    let hasError = false;
    if (!amountRaw || Number.isNaN(amount) || amount <= 0) {
      document.getElementById("txAmountError").textContent =
        "Enter a valid amount greater than 0.";
      hasError = true;
    }
    if (!date) {
      document.getElementById("txDateError").textContent = "Select a valid date.";
      hasError = true;
    }
    if (!category) {
      document.getElementById("txCategoryError").textContent = "Choose a category.";
      hasError = true;
    }
    if (!description) {
      document.getElementById("txDescriptionError").textContent =
        "Enter a short description.";
      hasError = true;
    }
    if (hasError) return;

    if (editId) {
      const idx = state.transactions.findIndex((t) => t.id === editId);
      if (idx !== -1) {
        state.transactions[idx] = {
          ...state.transactions[idx],
          type,
          amount,
          date,
          category,
          paymentMethod,
          description
        };
        showToast("Transaction updated.");
      }
    } else {
      state.transactions.push({
        id: generateId("tx"),
        type,
        amount,
        date,
        category,
        paymentMethod,
        description,
        createdAt: Date.now()
      });
      // Automatically switch active month if user added to a different month when empty
      if (state.transactions.length === 1) {
        activeMonth = date.slice(0, 7);
        document.getElementById("dashboardMonthPicker").value = activeMonth;
      }
      showToast(`${type === "income" ? "Income" : "Expense"} added successfully.`);
    }

    saveState();
    closeModal("transactionModal");
    renderAll();
  }

  // --------------------------------------------------------------------------
  // 3. Smart Budget Management
  // --------------------------------------------------------------------------

  function renderBudgetsView() {
    document.getElementById("budgetMonthLabel").textContent = formatMonthLabel(activeMonth);
    const catSelect = document.getElementById("catBudgetSelect");
    const prevSel = catSelect.value;
    catSelect.innerHTML = EXPENSE_CATEGORIES.map(
      (c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`
    ).join("");
    if (EXPENSE_CATEGORIES.includes(prevSel)) catSelect.value = prevSel;

    const monthlyInput = document.getElementById("monthlyBudgetInput");
    monthlyInput.value = state.monthlyBudget > 0 ? state.monthlyBudget : "";

    const curMonthExpenses = getMonthTransactions(activeMonth).filter(
      (tx) => tx.type === "expense"
    );
    const totalSpent = sumByType(curMonthExpenses, "expense");
    const limit = state.monthlyBudget;
    const status = getBudgetStatus(totalSpent, limit);

    document.getElementById("budgetTotalSpent").textContent = formatCurrency(totalSpent);
    document.getElementById("budgetTotalRemaining").textContent =
      limit > 0 ? formatCurrency(limit - totalSpent) : "—";
    document.getElementById("budgetUsagePct").textContent =
      limit > 0 ? `${status.pct.toFixed(1)}%` : "0%";

    const badge = document.getElementById("overallBudgetBadge");
    badge.className = `status-pill ${status.color}`;
    badge.textContent = status.label;

    const bar = document.getElementById("overallBudgetBar");
    bar.className = `progress-fill ${status.color === "neutral" ? "green" : status.color}`;
    bar.style.width = `${Math.min(100, Math.max(0, status.pct))}%`;

    const msgEl = document.getElementById("overallBudgetMessage");
    if (limit <= 0) {
      msgEl.textContent = "Set a monthly budget above to monitor overall spending limits.";
    } else if (status.color === "red") {
      msgEl.textContent = `Alert: Budget exceeded by ${formatCurrency(
        totalSpent - limit
      )}. Review your category spending below.`;
    } else if (status.color === "orange") {
      msgEl.textContent = `Warning: You are approaching your limit with ${formatCurrency(
        limit - totalSpent
      )} remaining.`;
    } else {
      msgEl.textContent = `Great discipline! Spending is well within budget (${formatCurrency(
        limit - totalSpent
      )} left).`;
    }

    // Category Budgets Grid
    const catTotals = getCategoryTotals(curMonthExpenses, "expense");
    const entries = Object.entries(state.categoryBudgets).filter(
      ([cat, val]) => EXPENSE_CATEGORIES.includes(cat) && Number(val) > 0
    );

    const grid = document.getElementById("categoryBudgetsGrid");
    const emptyEl = document.getElementById("categoryBudgetsEmpty");

    if (entries.length === 0) {
      grid.innerHTML = "";
      emptyEl.classList.remove("hidden");
      return;
    }

    emptyEl.classList.add("hidden");
    grid.innerHTML = entries
      .map(([cat, catLimit]) => {
        const spent = catTotals[cat] || 0;
        const catStatus = getBudgetStatus(spent, catLimit);
        const remaining = catLimit - spent;
        return `
          <div class="cat-budget-card">
            <div class="cat-budget-top">
              <strong>${escapeHtml(cat)}</strong>
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="status-pill ${catStatus.color}">${catStatus.label}</span>
                <button class="icon-btn danger" style="width:30px;height:30px;" type="button" data-delete-cat-budget="${escapeHtml(cat)}" title="Remove category budget" aria-label="Remove ${escapeHtml(cat)} budget">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                </button>
              </div>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${catStatus.color}" style="width: ${Math.min(100, catStatus.pct)}%"></div>
            </div>
            <div class="cat-budget-nums">
              <span>Spent: <strong>${formatCurrency(spent)}</strong></span>
              <span>Limit: <strong>${formatCurrency(catLimit)}</strong></span>
            </div>
            <div class="cat-budget-nums">
              <span>${catStatus.pct.toFixed(1)}% used</span>
              <span class="${remaining < 0 ? "text-rose" : "text-emerald"}">
                ${remaining >= 0 ? `${formatCurrency(remaining)} left` : `${formatCurrency(Math.abs(remaining))} over`}
              </span>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function handleMonthlyBudgetSubmit(e) {
    e.preventDefault();
    const errEl = document.getElementById("monthlyBudgetError");
    errEl.textContent = "";
    const val = Number(document.getElementById("monthlyBudgetInput").value);
    if (Number.isNaN(val) || val < 0) {
      errEl.textContent = "Enter a valid budget amount (0 or higher).";
      return;
    }
    state.monthlyBudget = val;
    saveState();
    showToast(val > 0 ? "Monthly budget updated." : "Monthly budget cleared.");
    renderAll();
  }

  function handleCategoryBudgetSubmit(e) {
    e.preventDefault();
    const errEl = document.getElementById("catBudgetError");
    errEl.textContent = "";
    const cat = document.getElementById("catBudgetSelect").value;
    const val = Number(document.getElementById("catBudgetAmount").value);
    if (!cat || Number.isNaN(val) || val <= 0) {
      errEl.textContent = "Select a category and enter a positive budget amount.";
      return;
    }
    state.categoryBudgets[cat] = val;
    document.getElementById("catBudgetAmount").value = "";
    saveState();
    showToast(`Budget set for ${cat}.`);
    renderAll();
  }

  // --------------------------------------------------------------------------
  // 4. Smart Spending Insights
  // --------------------------------------------------------------------------

  function computeInsightsData(monthStr) {
    const allExpenses = state.transactions.filter((tx) => tx.type === "expense");
    const monthExpenses = getMonthTransactions(monthStr).filter((tx) => tx.type === "expense");
    const prevMonth = getPreviousMonthStr(monthStr);
    const prevExpenses = getMonthTransactions(prevMonth).filter((tx) => tx.type === "expense");

    const hasEnoughData = allExpenses.length > 0;
    const monthTotal = sumByType(monthExpenses, "expense");
    const prevTotal = sumByType(prevExpenses, "expense");

    const catTotals = getCategoryTotals(monthExpenses, "expense");
    const prevCatTotals = getCategoryTotals(prevExpenses, "expense");
    const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);

    const highest = sortedCats.length > 0 ? sortedCats[0] : null;
    const lowest = sortedCats.length > 0 ? sortedCats[sortedCats.length - 1] : null;

    // Optional / unnecessary spending
    const optionalTotal = monthExpenses
      .filter((tx) => state.optionalCategories.includes(tx.category))
      .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

    // Average daily spending in activeMonth
    const daysInMonth = getDaysInMonth(monthStr);
    const isCurrentMonth = monthStr === getCurrentMonthStr();
    const elapsedDays = isCurrentMonth ? Math.max(1, new Date().getDate()) : daysInMonth;
    const avgDaily = monthTotal / elapsedDays;

    // Average monthly spending across all months that have expenses
    const monthsWithSpend = new Set(allExpenses.map((tx) => tx.date.slice(0, 7)));
    const allExpenseSum = sumByType(allExpenses, "expense");
    const avgMonthly = monthsWithSpend.size > 0 ? allExpenseSum / monthsWithSpend.size : 0;

    // MoM change
    let momPct = null;
    if (prevTotal > 0) {
      momPct = ((monthTotal - prevTotal) / prevTotal) * 100;
    }

    // Potential savings (e.g., 25% of optional spend + any category budget overages)
    let budgetOverages = 0;
    Object.entries(state.categoryBudgets).forEach(([cat, limit]) => {
      if (limit > 0 && (catTotals[cat] || 0) > limit) {
        budgetOverages += (catTotals[cat] || 0) - limit;
      }
    });
    const potentialSavings = Math.max(optionalTotal * 0.25, budgetOverages);

    // Budget usage %
    const budgetUsage =
      state.monthlyBudget > 0 ? (monthTotal / state.monthlyBudget) * 100 : null;

    // Generate rule-based suggestions strictly from actual data
    const suggestions = [];

    if (highest && monthTotal > 0) {
      const share = ((highest[1] / monthTotal) * 100).toFixed(1);
      suggestions.push({
        level: Number(share) >= 40 ? "warn" : "info",
        icon: "★",
        title: `You spent the most on ${highest[0]} (${formatCurrency(highest[1])})`,
        detail: `${highest[0]} accounts for ${share}% of your ${formatMonthLabel(
          monthStr
        )} expenses.`
      });
    }

    if (momPct !== null) {
      if (momPct > 10) {
        suggestions.push({
          level: "warn",
          icon: "↑",
          title: `Spending increased by ${momPct.toFixed(1)}% compared to last month`,
          detail: `You spent ${formatCurrency(monthTotal)} in ${formatMonthLabel(
            monthStr
          )} vs ${formatCurrency(prevTotal)} in ${formatMonthLabel(prevMonth)}.`
        });
      } else if (momPct < -5) {
        suggestions.push({
          level: "info",
          icon: "↓",
          title: `Great job! Spending dropped by ${Math.abs(momPct).toFixed(
            1
          )}% vs last month`,
          detail: `You reduced expenses by ${formatCurrency(
            prevTotal - monthTotal
          )} compared to ${formatMonthLabel(prevMonth)}.`
        });
      }
    }

    // Category-level MoM spikes
    Object.entries(catTotals).forEach(([cat, val]) => {
      const prevVal = prevCatTotals[cat] || 0;
      if (prevVal > 0 && val > prevVal * 1.2 && val - prevVal >= 200) {
        const inc = (((val - prevVal) / prevVal) * 100).toFixed(0);
        suggestions.push({
          level: "warn",
          icon: "!",
          title: `Your ${cat} expenses increased by ${inc}% compared to last month`,
          detail: `${cat} rose from ${formatCurrency(prevVal)} to ${formatCurrency(val)}.`
        });
      }
    });

    // Optional spending advice
    if (optionalTotal > 0 && monthTotal > 0) {
      const optShare = (optionalTotal / monthTotal) * 100;
      const topOptional = sortedCats.find(([cat]) =>
        state.optionalCategories.includes(cat)
      );
      if (optShare >= 25 && topOptional) {
        suggestions.push({
          level: "warn",
          icon: "✂",
          title: `You can save more by reducing ${topOptional[0].toLowerCase()} expenses`,
          detail: `Optional categories make up ${optShare.toFixed(
            1
          )}% (${formatCurrency(optionalTotal)}) of your monthly spend. Cutting 25% saves ${formatCurrency(
            optionalTotal * 0.25
          )}.`
        });
      } else {
        suggestions.push({
          level: "info",
          icon: "✓",
          title: `Optional spending is well-controlled at ${optShare.toFixed(1)}%`,
          detail: `Your discretionary categories total ${formatCurrency(
            optionalTotal
          )} this month.`
        });
      }
    }

    // Budget suggestions
    if (budgetUsage !== null) {
      if (budgetUsage > 100) {
        suggestions.push({
          level: "danger",
          icon: "⚠",
          title: "Your monthly budget has been exceeded",
          detail: `You are at ${budgetUsage.toFixed(1)}% of your ${formatCurrency(
            state.monthlyBudget
          )} limit. Pause non-essential purchases to recover.`
        });
      } else if (budgetUsage >= 80) {
        suggestions.push({
          level: "warn",
          icon: "◔",
          title: "Your monthly budget is almost exhausted",
          detail: `You have used ${budgetUsage.toFixed(1)}% of your monthly budget with ${formatCurrency(
            state.monthlyBudget - monthTotal
          )} remaining.`
        });
      } else {
        suggestions.push({
          level: "info",
          icon: "✓",
          title: `Budget pacing looks healthy (${budgetUsage.toFixed(1)}% used)`,
          detail: `You still have ${formatCurrency(
            state.monthlyBudget - monthTotal
          )} left in your ${formatMonthLabel(monthStr)} budget.`
        });
      }
    }

    // Category budget overages
    Object.entries(state.categoryBudgets).forEach(([cat, limit]) => {
      const spent = catTotals[cat] || 0;
      if (limit > 0 && spent > limit) {
        suggestions.push({
          level: "danger",
          icon: "⚠",
          title: `${cat} budget exceeded by ${formatCurrency(spent - limit)}`,
          detail: `Spent ${formatCurrency(spent)} against a category limit of ${formatCurrency(
            limit
          )}.`
        });
      }
    });

    if (suggestions.length === 0 && monthTotal === 0) {
      suggestions.push({
        level: "info",
        icon: "i",
        title: `No expenses recorded for ${formatMonthLabel(monthStr)}`,
        detail: `Your all-time average monthly spending is ${formatCurrency(
          avgMonthly
        )}. Add expenses in ${formatMonthLabel(monthStr)} for monthly comparisons.`
      });
    }

    return {
      hasEnoughData,
      monthTotal,
      highest,
      lowest,
      optionalTotal,
      avgDaily,
      elapsedDays,
      avgMonthly,
      monthsCount: monthsWithSpend.size,
      momPct,
      prevTotal,
      prevMonth,
      potentialSavings,
      budgetUsage,
      suggestions
    };
  }

  function renderOptionalCategoryChips() {
    const container = document.getElementById("optionalCategoryCheckboxes");
    container.innerHTML = EXPENSE_CATEGORIES.map((cat) => {
      const checked = state.optionalCategories.includes(cat);
      return `
        <label class="chip-toggle ${checked ? "checked" : ""}">
          <input type="checkbox" value="${escapeHtml(cat)}" ${checked ? "checked" : ""} />
          <span>${escapeHtml(cat)}</span>
        </label>
      `;
    }).join("");
  }

  function renderInsightsView() {
    renderOptionalCategoryChips();
    const data = computeInsightsData(activeMonth);

    document
      .getElementById("insightsInsufficientState")
      .classList.toggle("hidden", data.hasEnoughData);
    document
      .getElementById("insightsContentWrap")
      .classList.toggle("hidden", !data.hasEnoughData);

    if (!data.hasEnoughData) return;

    document.getElementById("insHighestCat").textContent = data.highest
      ? data.highest[0]
      : "None this month";
    document.getElementById("insHighestCatSub").textContent = data.highest
      ? `${formatCurrency(data.highest[1])} (${(
          (data.highest[1] / data.monthTotal) *
          100
        ).toFixed(1)}% of spend)`
      : `No expenses in ${formatMonthLabel(activeMonth)}`;

    document.getElementById("insLowestCat").textContent = data.lowest
      ? data.lowest[0]
      : "None this month";
    document.getElementById("insLowestCatSub").textContent = data.lowest
      ? `${formatCurrency(data.lowest[1])} (${(
          (data.lowest[1] / data.monthTotal) *
          100
        ).toFixed(1)}% of spend)`
      : `No expenses in ${formatMonthLabel(activeMonth)}`;

    document.getElementById("insOptionalTotal").textContent = formatCurrency(
      data.optionalTotal
    );
    const optPct = data.monthTotal > 0 ? (data.optionalTotal / data.monthTotal) * 100 : 0;
    document.getElementById("insOptionalSub").textContent = `${optPct.toFixed(
      1
    )}% of ${formatMonthLabel(activeMonth)} expenses`;

    document.getElementById("insAvgDaily").textContent = formatCurrency(data.avgDaily);
    document.getElementById("insAvgDailySub").textContent = `Averaged over ${data.elapsedDays} days`;

    document.getElementById("insAvgMonthly").textContent = formatCurrency(data.avgMonthly);
    document.getElementById("insAvgMonthlySub").textContent = `Across ${data.monthsCount} active month(s)`;

    const momEl = document.getElementById("insMoMChange");
    const momSubEl = document.getElementById("insMoMSub");
    if (data.momPct === null) {
      momEl.textContent = "N/A";
      momSubEl.textContent = `No data in ${formatMonthLabel(data.prevMonth)}`;
    } else {
      const sign = data.momPct > 0 ? "+" : "";
      momEl.textContent = `${sign}${data.momPct.toFixed(1)}%`;
      momSubEl.textContent = `vs ${formatCurrency(data.prevTotal)} in ${formatMonthLabel(
        data.prevMonth
      )}`;
    }

    document.getElementById("insPotentialSavings").textContent = formatCurrency(
      data.potentialSavings
    );

    document.getElementById("insBudgetUsage").textContent =
      data.budgetUsage !== null ? `${data.budgetUsage.toFixed(1)}%` : "Not Set";
    document.getElementById("insBudgetUsageSub").textContent =
      state.monthlyBudget > 0
        ? `Of ${formatCurrency(state.monthlyBudget)} monthly budget`
        : "Set a monthly budget to track";

    document.getElementById("insightsSuggestionsList").innerHTML = data.suggestions
      .map(
        (s) => `
        <div class="suggestion-item ${s.level}">
          <div class="suggestion-icon">${s.icon}</div>
          <div class="suggestion-text">
            <strong>${escapeHtml(s.title)}</strong>
            <p>${escapeHtml(s.detail)}</p>
          </div>
        </div>
      `
      )
      .join("");
  }

  // --------------------------------------------------------------------------
  // 5. Savings Goals
  // --------------------------------------------------------------------------

  function renderGoalsView() {
    const goals = state.goals;
    const totalSaved = goals.reduce((s, g) => s + Number(g.saved || 0), 0);
    const totalTarget = goals.reduce((s, g) => s + Number(g.target || 0), 0);
    const completed = goals.filter((g) => Number(g.saved) >= Number(g.target)).length;

    document.getElementById("goalsTotalCount").textContent = String(goals.length);
    document.getElementById("goalsTotalSaved").textContent = formatCurrency(totalSaved);
    document.getElementById("goalsTotalTarget").textContent = formatCurrency(totalTarget);
    document.getElementById("goalsCompletedCount").textContent = String(completed);

    const grid = document.getElementById("goalsGrid");
    const emptyEl = document.getElementById("goalsEmptyState");

    if (goals.length === 0) {
      grid.innerHTML = "";
      emptyEl.classList.remove("hidden");
      return;
    }

    emptyEl.classList.add("hidden");
    grid.innerHTML = goals
      .map((g) => {
        const target = Number(g.target);
        const saved = Number(g.saved);
        const remaining = Math.max(0, target - saved);
        const pct = target > 0 ? Math.min(100, (saved / target) * 100) : 0;
        const isDone = saved >= target;
        return `
          <article class="card goal-card">
            <div class="goal-card-head">
              <div>
                <h4>${escapeHtml(g.name)}</h4>
                <small style="color:var(--text-muted);">${pct.toFixed(1)}% completed</small>
              </div>
              <span class="status-pill ${isDone ? "green" : "neutral"}">
                ${isDone ? "Goal Reached!" : "In Progress"}
              </span>
            </div>

            <div class="progress-track lg">
              <div class="progress-fill green" style="width: ${pct}%"></div>
            </div>

            <div class="goal-amounts">
              <div>
                <small>Saved</small>
                <strong class="text-emerald">${formatCurrency(saved)}</strong>
              </div>
              <div>
                <small>Target</small>
                <strong>${formatCurrency(target)}</strong>
              </div>
              <div>
                <small>Remaining</small>
                <strong>${formatCurrency(remaining)}</strong>
              </div>
            </div>

            <div class="goal-actions">
              <button class="btn btn-primary btn-sm flex-1" type="button" data-progress-goal="${g.id}">Update Progress</button>
              <button class="icon-btn" type="button" data-edit-goal="${g.id}" title="Edit goal" aria-label="Edit goal">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
              </button>
              <button class="icon-btn danger" type="button" data-delete-goal="${g.id}" title="Delete goal" aria-label="Delete goal">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function openGoalModal(goal = null) {
    document.getElementById("goalNameError").textContent = "";
    document.getElementById("goalTargetError").textContent = "";
    document.getElementById("goalSavedError").textContent = "";
    document.getElementById("goalForm").reset();

    if (goal) {
      document.getElementById("goalModalTitle").textContent = "Edit Savings Goal";
      document.getElementById("goalEditId").value = goal.id;
      document.getElementById("goalName").value = goal.name;
      document.getElementById("goalTarget").value = goal.target;
      document.getElementById("goalSaved").value = goal.saved;
    } else {
      document.getElementById("goalModalTitle").textContent = "Create Savings Goal";
      document.getElementById("goalEditId").value = "";
      document.getElementById("goalSaved").value = "0";
    }
    openModal("goalModal");
  }

  function handleGoalSubmit(e) {
    e.preventDefault();
    document.getElementById("goalNameError").textContent = "";
    document.getElementById("goalTargetError").textContent = "";
    document.getElementById("goalSavedError").textContent = "";

    const editId = document.getElementById("goalEditId").value;
    const name = document.getElementById("goalName").value.trim();
    const target = Number(document.getElementById("goalTarget").value);
    const saved = Number(document.getElementById("goalSaved").value);

    let err = false;
    if (!name) {
      document.getElementById("goalNameError").textContent = "Enter a goal name.";
      err = true;
    }
    if (Number.isNaN(target) || target <= 0) {
      document.getElementById("goalTargetError").textContent =
        "Target must be greater than 0.";
      err = true;
    }
    if (Number.isNaN(saved) || saved < 0) {
      document.getElementById("goalSavedError").textContent =
        "Saved amount cannot be negative.";
      err = true;
    }
    if (err) return;

    if (editId) {
      const idx = state.goals.findIndex((g) => g.id === editId);
      if (idx !== -1) {
        state.goals[idx] = { ...state.goals[idx], name, target, saved };
        showToast("Savings goal updated.");
      }
    } else {
      state.goals.push({ id: generateId("goal"), name, target, saved });
      showToast("Savings goal created.");
    }

    saveState();
    closeModal("goalModal");
    renderAll();
  }

  function openGoalProgressModal(goal) {
    document.getElementById("goalProgressError").textContent = "";
    document.getElementById("goalProgressForm").reset();
    document.getElementById("goalProgressId").value = goal.id;
    document.getElementById(
      "goalProgressSubtitle"
    ).textContent = `${goal.name} — Currently saved ${formatCurrency(
      goal.saved
    )} of ${formatCurrency(goal.target)}`;
    openModal("goalProgressModal");
  }

  function handleGoalProgressSubmit(e) {
    e.preventDefault();
    const errEl = document.getElementById("goalProgressError");
    errEl.textContent = "";
    const id = document.getElementById("goalProgressId").value;
    const mode = document.getElementById("goalProgressMode").value;
    const amount = Number(document.getElementById("goalProgressAmount").value);

    if (Number.isNaN(amount) || amount < 0) {
      errEl.textContent = "Enter a valid amount (0 or higher).";
      return;
    }

    const goal = state.goals.find((g) => g.id === id);
    if (!goal) return;

    goal.saved = mode === "add" ? Number(goal.saved) + amount : amount;
    saveState();
    closeModal("goalProgressModal");
    showToast("Goal progress updated.");
    renderAll();
  }

  // --------------------------------------------------------------------------
  // 6. Reports & CSV Export
  // --------------------------------------------------------------------------

  function applyReportPreset(preset) {
    const today = getTodayStr();
    const startEl = document.getElementById("reportStartDate");
    const endEl = document.getElementById("reportEndDate");

    if (preset === "today") {
      startEl.value = today;
      endEl.value = today;
    } else if (preset === "week") {
      const d = new Date();
      d.setDate(d.getDate() - 6);
      startEl.value = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      endEl.value = today;
    } else if (preset === "month") {
      const ym = getCurrentMonthStr();
      startEl.value = `${ym}-01`;
      endEl.value = `${ym}-${pad2(getDaysInMonth(ym))}`;
    } else if (preset === "last30") {
      const d = new Date();
      d.setDate(d.getDate() - 29);
      startEl.value = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      endEl.value = today;
    } else if (preset === "all") {
      startEl.value = "";
      endEl.value = "";
    }
  }

  function getReportTransactions() {
    const start = document.getElementById("reportStartDate").value;
    const end = document.getElementById("reportEndDate").value;
    return state.transactions.filter((tx) => {
      if (start && tx.date < start) return false;
      if (end && tx.date > end) return false;
      return true;
    });
  }

  function renderReportsView() {
    const list = getReportTransactions();
    const income = sumByType(list, "income");
    const expenses = sumByType(list, "expense");
    const savings = income - expenses;
    const savingsRate = income > 0 ? (savings / income) * 100 : 0;

    document.getElementById("repIncome").textContent = formatCurrency(income);
    document.getElementById("repExpenses").textContent = formatCurrency(expenses);
    document.getElementById("repSavings").textContent = formatCurrency(savings);
    document.getElementById("repSavingsRate").textContent = `${savingsRate.toFixed(1)}%`;

    // Fixed benchmarks: Daily (today), Weekly (last 7 days), Monthly (current calendar month)
    const today = getTodayStr();
    const weekAgoDate = new Date();
    weekAgoDate.setDate(weekAgoDate.getDate() - 6);
    const weekAgo = `${weekAgoDate.getFullYear()}-${pad2(
      weekAgoDate.getMonth() + 1
    )}-${pad2(weekAgoDate.getDate())}`;
    const curMonth = getCurrentMonthStr();

    const dailySpend = state.transactions
      .filter((tx) => tx.type === "expense" && tx.date === today)
      .reduce((s, tx) => s + Number(tx.amount || 0), 0);
    const weeklySpend = state.transactions
      .filter((tx) => tx.type === "expense" && tx.date >= weekAgo && tx.date <= today)
      .reduce((s, tx) => s + Number(tx.amount || 0), 0);
    const monthlySpend = state.transactions
      .filter((tx) => tx.type === "expense" && tx.date.startsWith(curMonth))
      .reduce((s, tx) => s + Number(tx.amount || 0), 0);

    document.getElementById("repDailyTotal").textContent = formatCurrency(dailySpend);
    document.getElementById("repWeeklyTotal").textContent = formatCurrency(weeklySpend);
    document.getElementById("repMonthlyTotal").textContent = formatCurrency(monthlySpend);

    // Report Comparison Chart
    const hasData = list.length > 0;
    document.getElementById("reportComparisonEmpty").classList.toggle("hidden", hasData);
    destroyChart("reportComparison");
    if (hasData && typeof window.Chart !== "undefined") {
      const colors = getChartColors();
      charts.reportComparison = new Chart(
        document.getElementById("reportComparisonChart"),
        {
          type: "bar",
          data: {
            labels: ["Income", "Expenses", "Net Savings"],
            datasets: [
              {
                label: "Amount",
                data: [income, expenses, savings],
                backgroundColor: [
                  colors.emerald,
                  colors.rose,
                  savings >= 0 ? "#0ea5e9" : colors.rose
                ],
                borderRadius: 8
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: (ctx) => formatCurrency(ctx.parsed.y)
                }
              }
            },
            scales: {
              x: { ticks: { color: colors.text }, grid: { display: false } },
              y: {
                ticks: { color: colors.text, callback: (v) => formatCurrency(v) },
                grid: { color: colors.grid }
              }
            }
          }
        }
      );
    }

    // Category-wise Spending Table
    const catMap = {};
    list
      .filter((tx) => tx.type === "expense")
      .forEach((tx) => {
        if (!catMap[tx.category]) catMap[tx.category] = { count: 0, total: 0 };
        catMap[tx.category].count += 1;
        catMap[tx.category].total += Number(tx.amount || 0);
      });

    const catRows = Object.entries(catMap).sort((a, b) => b[1].total - a[1].total);
    const tbody = document.getElementById("reportCategoryBody");
    const emptyEl = document.getElementById("reportCategoryEmpty");

    if (catRows.length === 0) {
      tbody.innerHTML = "";
      emptyEl.classList.remove("hidden");
      return;
    }

    emptyEl.classList.add("hidden");
    tbody.innerHTML = catRows
      .map(([cat, info]) => {
        const share = expenses > 0 ? (info.total / expenses) * 100 : 0;
        return `
          <tr>
            <td><strong>${escapeHtml(cat)}</strong></td>
            <td>${info.count}</td>
            <td>${share.toFixed(1)}%</td>
            <td class="text-right"><strong>${formatCurrency(info.total)}</strong></td>
          </tr>
        `;
      })
      .join("");
  }

  function csvEscape(val) {
    const str = String(val ?? "");
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportReportCsv() {
    const list = getReportTransactions().sort((a, b) => b.date.localeCompare(a.date));
    if (list.length === 0) {
      showToast("No transactions available in this range to export.", "warn");
      return;
    }

    const headers = [
      "Date",
      "Type",
      "Category",
      "Description",
      "Payment Method",
      `Amount (${state.settings.currency})`
    ];
    const rows = list.map((tx) =>
      [
        tx.date,
        tx.type,
        tx.category,
        tx.description,
        tx.paymentMethod,
        Number(tx.amount).toFixed(2)
      ]
        .map(csvEscape)
        .join(",")
    );

    const csvContent = "\uFEFF" + [headers.map(csvEscape).join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    downloadBlob(blob, `spendwise-report-${getTodayStr()}.csv`);
    showToast(`Exported ${list.length} transaction(s) to CSV.`);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // --------------------------------------------------------------------------
  // 7. Settings & Data Backup
  // --------------------------------------------------------------------------

  function renderSettingsView() {
    document.getElementById("currencySelect").value = state.settings.currency;
    document.getElementById("themeSelect").value = state.settings.theme;
  }

  function exportJsonBackup() {
    const payload = {
      app: "SpendWise",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json"
    });
    downloadBlob(blob, `spendwise-backup-${getTodayStr()}.json`);
    showToast("Backup JSON downloaded.");
  }

  function handleJsonImport(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = parsed && parsed.data ? parsed.data : parsed;
        if (
          !incoming ||
          typeof incoming !== "object" ||
          !Array.isArray(incoming.transactions)
        ) {
          throw new Error("Invalid SpendWise backup format.");
        }

        openConfirmDialog({
          title: "Import Backup Data",
          message: `This will replace your current data with ${incoming.transactions.length} imported transaction(s). Continue?`,
          okLabel: "Import & Replace",
          onConfirm: () => {
            state = {
              ...getDefaultState(),
              ...incoming,
              settings: {
                ...getDefaultState().settings,
                ...(incoming.settings || {})
              }
            };
            saveState();
            applyTheme(state.settings.theme);
            renderAll();
            showToast("Backup imported successfully.");
          }
        });
      } catch (err) {
        console.error(err);
        showToast("Could not import file. Make sure it is a valid SpendWise JSON.", "error");
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  }

  // --------------------------------------------------------------------------
  // Event Binding
  // --------------------------------------------------------------------------

  function bindEvents() {
    // Sidebar & navigation
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    document.body.addEventListener("click", (e) => {
      const gotoBtn = e.target.closest("[data-goto]");
      if (gotoBtn) {
        switchView(gotoBtn.dataset.goto);
        return;
      }

      const closeModalBtn = e.target.closest("[data-close-modal]");
      if (closeModalBtn) {
        closeModal(closeModalBtn.dataset.closeModal);
        return;
      }

      // Edit transaction
      const editTxBtn = e.target.closest("[data-edit-tx]");
      if (editTxBtn) {
        const tx = state.transactions.find((t) => t.id === editTxBtn.dataset.editTx);
        if (tx) openTransactionModal(tx);
        return;
      }

      // Delete transaction
      const delTxBtn = e.target.closest("[data-delete-tx]");
      if (delTxBtn) {
        const tx = state.transactions.find((t) => t.id === delTxBtn.dataset.deleteTx);
        if (!tx) return;
        openConfirmDialog({
          title: "Delete Transaction",
          message: `Delete "${tx.description}" (${formatCurrency(tx.amount)})? This action cannot be undone.`,
          okLabel: "Delete",
          onConfirm: () => {
            state.transactions = state.transactions.filter((t) => t.id !== tx.id);
            saveState();
            renderAll();
            showToast("Transaction deleted.");
          }
        });
        return;
      }

      // Delete category budget
      const delCatBtn = e.target.closest("[data-delete-cat-budget]");
      if (delCatBtn) {
        const cat = delCatBtn.dataset.deleteCatBudget;
        openConfirmDialog({
          title: "Remove Category Budget",
          message: `Remove the monthly budget limit for ${cat}?`,
          okLabel: "Remove",
          onConfirm: () => {
            delete state.categoryBudgets[cat];
            saveState();
            renderAll();
            showToast(`Removed budget for ${cat}.`);
          }
        });
        return;
      }

      // Goal progress / edit / delete
      const progGoalBtn = e.target.closest("[data-progress-goal]");
      if (progGoalBtn) {
        const goal = state.goals.find((g) => g.id === progGoalBtn.dataset.progressGoal);
        if (goal) openGoalProgressModal(goal);
        return;
      }

      const editGoalBtn = e.target.closest("[data-edit-goal]");
      if (editGoalBtn) {
        const goal = state.goals.find((g) => g.id === editGoalBtn.dataset.editGoal);
        if (goal) openGoalModal(goal);
        return;
      }

      const delGoalBtn = e.target.closest("[data-delete-goal]");
      if (delGoalBtn) {
        const goal = state.goals.find((g) => g.id === delGoalBtn.dataset.deleteGoal);
        if (!goal) return;
        openConfirmDialog({
          title: "Delete Savings Goal",
          message: `Delete savings goal "${goal.name}"?`,
          okLabel: "Delete",
          onConfirm: () => {
            state.goals = state.goals.filter((g) => g.id !== goal.id);
            saveState();
            renderAll();
            showToast("Savings goal deleted.");
          }
        });
      }
    });

    // Mobile drawer
    document.getElementById("openSidebarBtn").addEventListener("click", openMobileSidebar);
    document.getElementById("closeSidebarBtn").addEventListener("click", closeMobileSidebar);
    document.getElementById("sidebarOverlay").addEventListener("click", closeMobileSidebar);

    // Month picker
    const monthPicker = document.getElementById("dashboardMonthPicker");
    monthPicker.value = activeMonth;
    monthPicker.addEventListener("change", (e) => {
      if (e.target.value) {
        activeMonth = e.target.value;
        renderDashboard();
        renderBudgetsView();
        renderInsightsView();
      }
    });

    // Theme toggle
    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      const next = state.settings.theme === "dark" ? "light" : "dark";
      applyTheme(next);
      saveState();
      renderDashboardCharts();
      renderReportsView();
    });

    // Quick Add triggers
    [
      "topAddBtn",
      "sidebarAddBtn",
      "welcomeAddFirstBtn",
      "txAddBtn",
      "txEmptyAddBtn",
      "insightsAddTxBtn"
    ].forEach((id) => {
      document.getElementById(id).addEventListener("click", () => openTransactionModal());
    });

    document.getElementById("welcomeSetBudgetBtn").addEventListener("click", () => {
      switchView("budgets");
    });

    // Transaction Modal type toggle
    document.querySelectorAll(".type-btn").forEach((btn) => {
      btn.addEventListener("click", () => setModalTxType(btn.dataset.txType));
    });
    document
      .getElementById("transactionForm")
      .addEventListener("submit", handleTransactionSubmit);

    // Transaction filters
    [
      "txSearchInput",
      "txFilterType",
      "txFilterCategory",
      "txFilterDateFrom",
      "txFilterDateTo",
      "txSortBy"
    ].forEach((id) => {
      document.getElementById(id).addEventListener("input", renderTransactionsView);
      document.getElementById(id).addEventListener("change", renderTransactionsView);
    });

    document.getElementById("txResetFiltersBtn").addEventListener("click", () => {
      document.getElementById("txSearchInput").value = "";
      document.getElementById("txFilterType").value = "all";
      document.getElementById("txFilterCategory").value = "all";
      document.getElementById("txFilterDateFrom").value = "";
      document.getElementById("txFilterDateTo").value = "";
      document.getElementById("txSortBy").value = "date-desc";
      renderTransactionsView();
    });

    // Budgets forms
    document
      .getElementById("monthlyBudgetForm")
      .addEventListener("submit", handleMonthlyBudgetSubmit);
    document
      .getElementById("categoryBudgetForm")
      .addEventListener("submit", handleCategoryBudgetSubmit);

    // Optional categories toggle in Insights
    document
      .getElementById("optionalCategoryCheckboxes")
      .addEventListener("change", (e) => {
        if (e.target.matches("input[type='checkbox']")) {
          const cat = e.target.value;
          if (e.target.checked) {
            if (!state.optionalCategories.includes(cat)) {
              state.optionalCategories.push(cat);
            }
          } else {
            state.optionalCategories = state.optionalCategories.filter((c) => c !== cat);
          }
          saveState();
          renderInsightsView();
          renderDashboardInsightsPreview();
        }
      });

    // Savings Goals
    document.getElementById("addGoalBtn").addEventListener("click", () => openGoalModal());
    document
      .getElementById("goalsEmptyAddBtn")
      .addEventListener("click", () => openGoalModal());
    document.getElementById("goalForm").addEventListener("submit", handleGoalSubmit);
    document
      .getElementById("goalProgressForm")
      .addEventListener("submit", handleGoalProgressSubmit);

    // Reports
    const presetEl = document.getElementById("reportPeriodPreset");
    applyReportPreset(presetEl.value);
    presetEl.addEventListener("change", () => {
      applyReportPreset(presetEl.value);
      renderReportsView();
    });
    ["reportStartDate", "reportEndDate"].forEach((id) => {
      document.getElementById(id).addEventListener("change", () => {
        presetEl.value = "custom";
        renderReportsView();
      });
    });
    document.getElementById("exportCsvBtn").addEventListener("click", exportReportCsv);

    // Settings
    document.getElementById("currencySelect").addEventListener("change", (e) => {
      if (CURRENCIES[e.target.value]) {
        state.settings.currency = e.target.value;
        saveState();
        renderAll();
        showToast(`Currency changed to ${e.target.value}.`);
      }
    });

    document.getElementById("themeSelect").addEventListener("change", (e) => {
      applyTheme(e.target.value);
      saveState();
      renderDashboardCharts();
      renderReportsView();
    });

    document.getElementById("exportJsonBtn").addEventListener("click", exportJsonBackup);
    document.getElementById("importJsonInput").addEventListener("change", handleJsonImport);

    document.getElementById("resetAllDataBtn").addEventListener("click", () => {
      openConfirmDialog({
        title: "Clear All SpendWise Data",
        message:
          "Are you sure you want to permanently delete all transactions, budgets, savings goals, and reset preferences?",
        okLabel: "Yes, Clear Everything",
        onConfirm: () => {
          state = getDefaultState();
          localStorage.removeItem(STORAGE_KEY);
          applyTheme(state.settings.theme);
          renderAll();
          showToast("All data has been cleared.");
        }
      });
    });

    // Confirmation dialog OK button
    document.getElementById("confirmOkBtn").addEventListener("click", () => {
      const cb = confirmCallback;
      confirmCallback = null;
      closeModal("confirmModal");
      if (typeof cb === "function") cb();
    });

    // Close modals when clicking backdrop or pressing Escape
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.classList.add("hidden");
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document
          .querySelectorAll(".modal-backdrop:not(.hidden)")
          .forEach((m) => m.classList.add("hidden"));
        closeMobileSidebar();
      }
    });

    // Back to top button
    const backTopBtn = document.getElementById("backToTopBtn");
    window.addEventListener("scroll", () => {
      backTopBtn.classList.toggle("visible", window.scrollY > 260);
    });
    backTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // --------------------------------------------------------------------------
  // Initialize App
  // --------------------------------------------------------------------------

  document.addEventListener("DOMContentLoaded", () => {
    applyTheme(state.settings.theme);
    bindEvents();
    renderAll();
  });
})();
