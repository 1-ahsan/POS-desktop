# Tradeflow Prime

A modern, feature-rich Point of Sale (POS) and inventory management desktop application built for small to medium businesses. Manage your sales, purchases, inventory, customers, and suppliers all in one place.

## Features

### Sales Management
- Create sales with walk-in or registered customers
- Apply discounts and taxes (percentage or fixed amount)
- Track payment status (paid, partial, due)
- Generate and print sales receipts
- Process sale returns with stock restoration

### Purchase Management
- Record purchases from suppliers
- Track purchase dues and payments
- Process purchase returns
- Automatic stock updates on purchase

### Inventory Control
- Product management with categories and units
- Real-time stock tracking
- Low stock alerts and notifications
- Bulk import products via CSV or Excel files   

### Customer & Supplier Management
- Maintain customer database with contact details
- Track customer purchase history and dues
- Manage supplier information
- Import/export data via CSV or Excel

### Financial Tracking
- Dashboard with sales and purchase summaries
- Due management for both sales and purchases
- Payment tracking and history
- Comprehensive reports with filters

### Additional Features
- Multi-currency support (50+ currencies)
- Dark and light theme
- Receipt printing with business logo
- PDF export for receipts and reports
- Admin user management
- Data backup and restore

## Tech Stack

### Frontend
- **React 18** - UI library
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework
- **Lucide React** - Icon library

### Backend
- **Electron** - Desktop application framework
- **Node.js** - JavaScript runtime
- **SQLite3** - Embedded database
- **bcryptjs** - Password hashing

### Libraries
- **xlsx** - Excel file parsing
- **uuid** - Unique ID generation

## Prerequisites

Before you begin, make sure you have the following installed:

- [Node.js](https://nodejs.org/) (v16 or higher)
- [npm](https://www.npmjs.com/) (comes with Node.js)
- [Git](https://git-scm.com/) (optional, for cloning)

## Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/wajid69/tradeflow.git
   cd tradeflowprime
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```
   This will start both the Vite dev server and Electron app.

4. **Build for production**
   ```bash
   npm run build
   ```

## Default Login

On first launch, use these credentials:

- **Username:** `apexvim`
- **Password:** `apex5475`

You can change the password or add more admin users from Settings.

## Project Structure

```
tradeflowprime
├── src/                    # React frontend source
│   ├── components/         # UI components
│   │   ├── common/         # Reusable components
│   │   └── pages/          # Page components
│   ├── contexts/           # React contexts
│   └── utils/              # Utility functions
├── services/               # Backend services
├── database/               # Database setup
├── main.js                 # Electron main process
├── preload.js              # Electron preload script
└── package.json
```

## Configuration

### Business Settings
Navigate to **Settings** to configure:
- Business name, address, phone, email
- Business logo (appears on receipts)
- Default tax rate
- Currency (50+ options available)

### Admin Management
From Settings, you can:
- Add new admin users
- Edit existing admin credentials
- Delete admin accounts (minimum one required)

## Data Import

The application supports importing data from CSV and Excel files:

### Supported File Types
- `.csv` - Comma-separated values
- `.xlsx` - Excel workbook
- `.xls` - Legacy Excel format

### Import Locations
- **Products** - Utilities > Products > Import
- **Categories** - Utilities > Categories > Import
- **Customers** - Utilities > Customers > Import
- **Suppliers** - Utilities > Suppliers > Import

### CSV/Excel Format

**Products:**
| Name | Category | Unit | Purchase Price | Sale Price | Min Stock | Description |

**Customers:**
| Name | Phone | Email | Address | City |

**Suppliers:**
| Name | Phone | Email | Address | City | Contact Person |

**Categories:**
| Name | Description |

## Keyboard Shortcuts

- `Ctrl + =` - Zoom in
- `Ctrl + -` - Zoom out
- `Ctrl + 0` - Reset zoom

## Troubleshooting

### Database Issues
The database file is stored at:
- **Windows:** `%APPDATA%/tradeflowprimer/electronic-accessories.db`
- **macOS:** `~/Library/Application Support/tradeflowprimer/`
- **Linux:** `~/.config/tradeflowprimer/`

### Clear All Data
If you need to start fresh:
1. Go to Settings
2. Scroll to "Danger Zone"
3. Click "Clear All Data"
4. Type `DELETE ALL DATA` to confirm

Note: This preserves admin accounts and settings.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is licensed under the MIT License.

## Support

For issues and feature requests, please open an issue on GitHub.

---

Built with ❤️ using Electron and React by HatBrain
