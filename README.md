# 💷 London Tax Calculator - Chrome Extension

> Instantly calculate your **take-home pay** after UK income tax and National Insurance, directly in your browser.

---

## Features

- **Popup calculator** - type any gross salary and get a full breakdown in one click
- **Right-click on any number** - select a salary on any webpage, right-click, and see the result in an overlay without leaving the page
- **Smart number parsing** - handles `110k`, `£55,000`, `110.000`, `110,000` and more
- **Full deductions breakdown** - Income Tax per band + National Insurance
- **Annual & monthly figures** - every number shown both ways
- **Personal allowance taper** - correctly handles salaries over £100,000
- **UK 2025/26 tax year** rates

---

## Tax Rules Applied

| | Rate | On earnings |
|---|---|---|
| Personal Allowance | 0% | Up to £12,570 |
| Basic Rate | 20% | £12,571 – £50,270 |
| Higher Rate | 40% | £50,271 – £125,140 |
| Additional Rate | 45% | Over £125,140 |
| NI (Employee) | 8% | £12,570 – £50,270 |
| NI (Employee) | 2% | Over £50,270 |

> Personal allowance is tapered by £1 for every £2 earned over £100,000, and is fully withdrawn above £125,140.

---

## Installation

> The extension is not published on the Chrome Web Store. Load it manually in developer mode.

1. [Download or clone this repository](https://github.com/fucandreaci/london-tax-calculator.git)
   ```bash
   git clone https://github.com/fucandreaci/london-tax-calculator.git
   ```
2. Open Chrome and go to `chrome://extensions`
3. Enable **Developer mode** (toggle in the top-right corner)
4. Click **Load unpacked**
5. Select the cloned folder

The extension icon will appear in your toolbar.

---

## Usage

### Popup

Click the **£** icon in the Chrome toolbar, type a gross annual salary, and press **Calculate** (or hit Enter).

### Right-click on a number

1. Select any salary figure on a webpage (e.g. a job listing)
2. Right-click the selection
3. Choose **"Calculate after-tax for '…'"**
4. A modal appears on the page with the full breakdown - close it with **✕**, click outside, or press **Escape**

**Supported formats for the right-click selection:**

| Input | Interpreted as |
|---|---|
| `55000` | £55,000 |
| `55,000` | £55,000 |
| `55.000` | £55,000 |
| `£55,000` | £55,000 |
| `110k` / `110K` | £110,000 |
| `125k` | £125,000 |

---

## Project Structure

```
london-tax-calculator/
├── manifest.json       # Extension manifest (MV3)
├── background.js       # Service worker - context menu + page modal injection
├── popup.html          # Toolbar popup markup
├── popup.css           # Popup styles
├── popup.js            # Popup tax calculation logic
└── icons/
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

---

## Permissions

| Permission | Reason |
|---|---|
| `contextMenus` | Adds the right-click menu item on selected text |
| `scripting` | Injects the result modal into the active page |
| `activeTab` | Allows injection into the currently active tab only |

---

## Contributing

Pull requests are welcome. For major changes, please open an issue first.

1. Fork the repo
2. Create a feature branch (`git checkout -b feature/my-change`)
3. Commit your changes
4. Push and open a Pull Request

