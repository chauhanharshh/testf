# Current Project Structure Analysis

## 1. Project Overview
- **Framework**: React 18.3.1 (with TypeScript)
- **Build Tool**: Vite 6.3.5
- **Routing**: React Router 7.13.0
- **Styling**: TailwindCSS 4, Material UI 7, Radix UI
- **Runtime**: Hybrid (Web + Tauri Desktop)

## 2. Routes Breakdown

### Hotel Management Routes (PMS)
- `/hotel/dashboard`: Main hotel overview
- `/hotel/check-in`: Guest check-in process
- `/hotel/checkout`: Guest check-out process
- `/hotel/reservations`: Booking/Reservation management
- `/hotel/bills`: Bill management
- `/hotel/invoices`: Invoice listing and generation
- `/hotel/expenses`: Hotel expense tracking
- `/hotel/advances`: Advance payment management
- `/hotel/misc-charges`: Miscellaneous charges
- `/hotel/rooms`: Room management
- `/hotel/bookings`: Detailed bookings list/grid/calendar
- `/hotel/guests`: Guest database
- `/hotel/reports`: Hotel performance reports
- `/hotel/settings`: Hotel-specific settings
- `/hotel/gst/*`: Room GST, Summary, Misc GST reports

### Restaurant Management Routes (RMS)
- `/hotel/restaurant/rooms`: Table/Room selector for POS
- `/hotel/restaurant/pos`: Point of Sale interface
- `/hotel/restaurant/menu`: Menu management
- `/hotel/restaurant/invoices`: Restaurant invoice management
- `/hotel/restaurant/kots`: KOT (Kitchen Order Ticket) management
- `/hotel/restaurant/kot-wall`: Live KOT display
- `/hotel/restaurant/stewards`: Steward/Staff management
- `/hotel/restaurant/tables`: Table management
- `/hotel/restaurant/sales-report`: Restaurant-specific sales data
- `/hotel/restaurant/day-closing`: Restaurant daily wrap-up

### Admin Routes
- `/admin/dashboard`: Global overview
- `/admin/hotels`: Multiple hotel management
- `/admin/users`: User and role management
- `/admin/system/*`: Backup, About, Features
- `/admin/license/*`: License management
- `/superadmin/*`: Super admin panels

## 3. Components Breakdown

### Module-Specific Folders
- `src/pms/*`: Hotel-specific logic and components
- `src/rms/*`: Restaurant-specific logic and components
- `src/admin/*`: Admin-specific logic and components

### Shared Components (`src/shared`)
- **UI Components**: Buttons, Modals, Inputs, Data Tables (located in `src/shared/components`)
- **Layouts**: Navbar, Sidebar, Page wrappers
- **Contexts**: `AuthContext`, `PMSContext` (handles global state like hotel info)
- **Pages**: Many pages currently reside in `src/shared/pages` and are shared between `admin` and `hotel` modules (e.g., `CheckIn`, `CheckOut`).

## 4. API Endpoints Usage
The application uses a central API configuration.
- **Base URL**: Configured via `.env` files (`VITE_API_URL`).
- **Authentication**: Bearer token based, handled in `AuthContext` and axios interceptors.
- **Modules**:
    - `Hotel`: `/bookings`, `/check-ins`, `/invoices`, `/rooms`
    - `Restaurant`: `/restaurant/orders`, `/restaurant/menu`, `/restaurant/invoices`
    - `Admin`: `/users`, `/hotels`, `/system-stats`

## 5. Dependencies & State
- **State Management**: React Context (`AuthContext`, `PMSContext`)
- **Forms**: `react-hook-form`
- **Data Fetching**: `axios`
- **Notifications**: `sonner`
- **Icons**: `lucide-react`, `@mui/icons-material`
