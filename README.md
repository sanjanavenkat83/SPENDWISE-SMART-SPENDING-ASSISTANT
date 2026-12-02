# SpendWise – Smart Spending Assistant

SpendWise is a modern, responsive, 100% browser-based personal finance management dashboard built with pure HTML5, CSS3, Vanilla JavaScript, and Chart.js. All data is stored privately in your browser's `localStorage` with zero backend, database, or login required.

## Key Features

- **Financial Overview Dashboard**: Track Total Balance, Total Income, Total Expenses, Remaining Monthly Budget, and Net Savings with month-over-month comparisons and 4 live interactive Chart.js visualizations.
- **Transaction Management**: Add, edit, and delete income and expense entries with search, category/date/type filters, and sorting by date or amount.
- **Smart Budget Management**: Set overall monthly and per-category budgets with real-time progress bars and Green / Orange / Red threshold notifications.
- **Smart Spending Insights**: Rule-based financial intelligence computed strictly from your real transactions (highest/lowest categories, optional/unnecessary spending tracker, daily & monthly averages, MoM changes, and actionable savings tips).
- **Savings Goals**: Create target goals, log contributions or set progress, and track remaining amounts and completion status.
- **Reports & Analytics**: Daily, Weekly, and Monthly expense benchmarks, custom date-range comparisons, category breakdowns, and one-click CSV export.
- **Settings & Data Portability**: Currency switcher (default `₹` INR), Light/Dark theme toggle, JSON backup export/import, and confirmed data reset.

## Project Structure

All files are kept directly in the root directory for seamless static hosting and GitHub Pages compatibility:

```text
.
├── index.html      # Main application markup and views
├── style.css       # Light/Dark themes, responsive layout, and components
├── script.js       # State management, calculations, charts, and LocalStorage persistence
├── README.md       # Project documentation and deployment guide
└── .gitignore      # Standard ignored system and editor files
```

## Running Locally

Simply open `index.html` in any modern web browser, or serve the folder using a static server (e.g., `npx serve .` or VS Code Live Server).

## Deploying to GitHub Pages

1. Create a new repository on GitHub (for example, `spendwise`).
2. Push all 5 root files (`index.html`, `style.css`, `script.js`, `README.md`, `.gitignore`) to the `main` branch.
3. Open **Settings → Pages** in your GitHub repository.
4. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, then click **Save**.
5. Your live SpendWise site will be available at `https://<your-username>.github.io/<repository-name>/`.
