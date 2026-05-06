# Delete Organization Data - Wireframes Specification

## 📱 Responsive Wireframe Layouts

### Desktop (1440px+)

#### Modal Container
```
┌─────────────────────────────────────────────────────────────┐
│                    Delete Entire Organization Data          │
│  ● ● ● ● ●                                              ✕  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│                     [STEP CONTENT AREA]                    │
│                                                             │
│                     600px max-width                        │
│                     Centered horizontally                 │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                [Previous]    [Step X/5]    [Next]           │
└─────────────────────────────────────────────────────────────┘
```

#### Step 1 - Export Backup (Desktop)
```
┌─────────────────────────────────────────────────────────────┐
│                    Delete Entire Organization Data          │
│  ● ○ ○ ○ ○                                              ✕  │
├─────────────────────────────────────────────────────────────┤
│  ⚠️  Export Backup (Recommended)                            │
│                                                             │
│  We strongly recommend exporting a backup before            │
│  proceeding. This ensures you have a copy of all data        │
│  in case you need to restore it later.                      │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 📦 Backup Details                                  │    │
│  │ • Products: ~1,234 items                           │    │
│  │ • Transactions: ~5,678 records                     │    │
│  │ • Orders: ~3,456 orders                            │    │
│  │ • Estimated size: ~25 MB                           │    │
│  │ • Format: JSON + CSV                               │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                             │
│  [📥 Export Backup]    [Skip and Continue]                │
└─────────────────────────────────────────────────────────────┘
```

#### Step 2 - Organization Summary (Desktop)
```
┌─────────────────────────────────────────────────────────────┐
│                    Delete Entire Organization Data          │
│  ○ ● ○ ○ ○                                              ✕  │
├─────────────────────────────────────────────────────────────┤
│  📋 Review Organization Details                              │
│                                                             │
│  ┌─────────────────────┬─────────────────────────────────┐ │
│  │ Organization Info    │ Collections to be Deleted       │ │
│  ├─────────────────────┼─────────────────────────────────┤ │
│  │ ID: ORG-vLGcTxjfQ2  │ ✓ Products (1,234)             │ │
│  │ Name: ACME Corp     │ ✓ Warehouses (5)                │ │
│  │ Created: Jan 2023   │ ✓ Inventory (8,901)            │ │
│  │ Admin: john@acme.com│ ✓ Transactions (5,678)         │ │
│  │                     │ ✓ Orders (3,456)                │ │
│  │                     │ ✓ Transfers (234)               │ │
│  │                     │ ✓ Stocktakes (89)               │ │
│  │                     │ ✓ Audit Logs (12,345)           │ │
│  │                     │ ✓ Users (15)                    │ │
│  │                     │ ✓ Sub Accounts (3)               │ │
│  │                     │                                 │ │
│  │                     │ Total: ~32,032 records          │ │
│  └─────────────────────┴─────────────────────────────────┘ │
│                                                             │
│  ⚠️  This action is irreversible and cannot be undone.       │
│                                                             │
│                    [Previous]    [Review & Confirm]       │
└─────────────────────────────────────────────────────────────┘
```

#### Step 3 - Confirmation Input (Desktop)
```
┌─────────────────────────────────────────────────────────────┐
│                    Delete Entire Organization Data          │
│  ○ ○ ● ○ ○                                              ✕  │
├─────────────────────────────────────────────────────────────┤
│  🔒 Confirm Deletion                                        │
│                                                             │
│  ⚠️  This is the final confirmation step. Once you         │
│  confirm, the deletion process will begin.                 │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ ☐ I understand this action cannot be undone and     │    │
│  │   will permanently delete all organization data.   │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                             │
│  Type the confirmation text exactly as shown below:         │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ DELETE ORG-vLGcTxjfQ2                              │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                             │
│  ❌ Confirmation text does not match                       │
│                                                             │
│                    [Previous]    [Confirm Delete]         │
└─────────────────────────────────────────────────────────────┘
```

#### Step 4 - Google Reauthentication (Desktop)
```
┌─────────────────────────────────────────────────────────────┐
│                    Delete Entire Organization Data          │
│  ○ ○ ○ ● ○                                              ✕  │
├─────────────────────────────────────────────────────────────┤
│  🔐 Re-authenticate with Google                            │
│                                                             │
│  For security, please re-authenticate with your Google     │
│  account to proceed with the deletion.                     │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  [🔍] Re-authenticate with Google                   │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ ✅ Successfully authenticated as:                  │    │
│  │ john@acme.com                                      │    │
│  │ Email verified: ✓                                  │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                             │
│                    [Previous]    [Continue]               │
└─────────────────────────────────────────────────────────────┘
```

#### Step 5 - Final Choice (Desktop)
```
┌─────────────────────────────────────────────────────────────┐
│                    Delete Entire Organization Data          │
│  ○ ○ ○ ○ ●                                              ✕  │
├─────────────────────────────────────────────────────────────┤
│  ⚡ Choose Deletion Method                                   │
│                                                             │
│  Select how you want to delete your organization data:      │
│                                                             │
│  ┌─────────────────────┬─────────────────────────────────┐ │
│  │ ○ Soft Delete        │ Hard Delete                    │ │
│  │                     │                                 │ │
│  │ • Data hidden       │ ○ Immediate permanent deletion │ │
│  │   immediately       │                                 │ │
│  │ • 7-day grace       │ • No recovery possible         │ │
│  │   period           │                                 │ │
│  │ • Can be restored  │ • Requires extra permission     │ │
│  │   anytime          │                                 │ │
│  │ • Recommended      │                                 │ │
│  └─────────────────────┴─────────────────────────────────┘ │
│                                                             │
│  ⚠️  Once started, this process cannot be cancelled.       │
│                                                             │
│  [🚨 Delete Organization Data]                              │
│                                                             │
│                    [Previous]    [Start Deletion]          │
└─────────────────────────────────────────────────────────────┘
```

### Laptop (1024px)

#### Modal Container (Laptop)
```
┌─────────────────────────────────────────────────┐
│           Delete Entire Organization Data        │
│  ● ● ● ● ●                                    ✕ │
├─────────────────────────────────────────────────┤
│                                                 │
│              [STEP CONTENT AREA]                 │
│              500px max-width                     │
│                                                 │
├─────────────────────────────────────────────────┤
│          [Previous]  [Step X/5]  [Next]         │
└─────────────────────────────────────────────────┘
```

#### Step Layout Changes (Laptop)
- Single column layout instead of 2-column
- Larger touch targets (44px minimum)
- Stacked action buttons
- More compact spacing
- Simplified data presentation

### Tablet (768px)

#### Modal Container (Tablet)
```
┌─────────────────────────────────────────┐
│        Delete Entire Organization Data  │
│ ● ● ● ● ●                             ✕ │
├─────────────────────────────────────────┤
│                                         │
│           [STEP CONTENT AREA]           │
│           90% width, max 450px          │
│                                         │
├─────────────────────────────────────────┤
│        [Previous]  [Step X/5]  [Next]   │
└─────────────────────────────────────────┘
```

#### Step 2 - Organization Summary (Tablet)
```
┌─────────────────────────────────────────┐
│        Delete Entire Organization Data  │
│ ○ ● ○ ○ ○                             ✕ │
├─────────────────────────────────────────┤
│ 📋 Review Organization Details          │
│                                         │
│ ┌─────────────────────────────────────┐ │
│ │ Organization: ACME Corp              │ │
│ │ ID: ORG-vLGcTxjfQ2                   │ │
│ │ Created: Jan 2023                    │ │
│ │ Admin: john@acme.com                 │ │
│ └─────────────────────────────────────┘ │
│                                         │
│ Collections to be Deleted:              │
│ ✓ Products (1,234)                      │
│ ✓ Warehouses (5)                        │
│ ✓ Inventory (8,901)                     │
│ ✓ Transactions (5,678)                  │
│ ✓ Orders (3,456)                        │
│ ✓ Transfers (234)                       │
│ ✓ Stocktakes (89)                       │
│ ✓ Audit Logs (12,345)                   │
│ ✓ Users (15)                            │
│ ✓ Sub Accounts (3)                      │
│                                         │
│ Total: ~32,032 records                  │
│                                         │
│ ⚠️ This action is irreversible.         │
│                                         │
│        [Previous]  [Review & Confirm]   │
└─────────────────────────────────────────┘
```

### Mobile (375px)

#### Full-Screen Modal (Mobile)
```
┌─────────────────────────────────┐
│ ← Delete Entire Organization   │
│ ● ● ● ● ●                     ✕ │
├─────────────────────────────────┤
│                                 │
│        [STEP CONTENT AREA]      │
│        Full screen width        │
│        Scrollable content       │
│                                 │
├─────────────────────────────────┤
│                                 │
│      [STICKY ACTION AREA]      │
│                                 │
└─────────────────────────────────┘
```

#### Step 1 - Export Backup (Mobile)
```
┌─────────────────────────────────┐
│ ← Delete Entire Organization   │
│ ● ○ ○ ○ ○                     ✕ │
├─────────────────────────────────┤
│ ⚠️ Export Backup                │
│                                 │
│ We recommend exporting a       │
│ backup before proceeding.       │
│                                 │
│ ┌─────────────────────────────┐ │
│ │ 📦 Backup Details           │ │
│ │ • ~32,032 records          │ │
│ │ • ~25 MB size              │ │
│ │ • JSON + CSV format        │ │
│ └─────────────────────────────┘ │
│                                 │
│                                 │
│ ┌─────────────────────────────┐ │
│ │      📥 Export Backup       │ │
│ └─────────────────────────────┘ │
│                                 │
│        Skip and Continue        │
│                                 │
├─────────────────────────────────┤
│                                 │
│      [Previous]  [Continue]     │
│                                 │
└─────────────────────────────────┘
```

#### Step 5 - Final Choice (Mobile)
```
┌─────────────────────────────────┐
│ ← Delete Entire Organization   │
│ ○ ○ ○ ○ ●                     ✕ │
├─────────────────────────────────┤
│ ⚡ Choose Deletion Method        │
│                                 │
│ Select deletion method:          │
│                                 │
│ ┌─────────────────────────────┐ │
│ │ ○ Soft Delete               │ │
│ │   • 7-day grace period      │ │
│ │   • Can be restored         │ │
│ │   • Recommended             │ │
│ │                             │ │
│ │ ○ Hard Delete               │ │
│ │   • Immediate deletion      │ │
│ │   • No recovery             │ │
│ └─────────────────────────────┘ │
│                                 │
│ ⚠️ Cannot be cancelled once     │
│ started.                        │
│                                 │
│ ┌─────────────────────────────┐ │
│ │ 🚨 Delete Organization      │ │
│ │    Data                     │ │
│ └─────────────────────────────┘ │
│                                 │
├─────────────────────────────────┤
│                                 │
│      [Previous]  [Start]        │
│                                 │
└─────────────────────────────────┘
```

## 🎯 Progress Panel (All Breakpoints)

### Desktop/Laptop
```
┌─────────────────────────────────────────────────────────────┐
│ 🔄 Deletion Progress                                         │
│ ████████████████████████████████████░░░░ 75%                │
│                                                             │
│ ┌─────────────────────────────────────────────────────┐    │
│ │ [12:34:56] Starting deletion process...           │    │
│ │ [12:34:57] Deleting products collection...         │    │
│ │ [12:35:02] ✓ Deleted 1,234 products               │    │
│ │ [12:35:03] Deleting warehouses collection...       │    │
│ │ [12:35:05] ✓ Deleted 5 warehouses                  │    │
│ │ [12:35:06] Deleting inventory collection...        │    │
│ │ [12:35:12] Currently deleting inventory (5,234/8,901)│    │
│ └─────────────────────────────────────────────────────┘    │
│                                                             │
│                    [Cancel] (disabled after start)        │
└─────────────────────────────────────────────────────────────┘
```

### Tablet/Mobile
```
┌─────────────────────────────────────┐
│ 🔄 Deletion Progress               │
│ ████████████████████░░░░ 75%       │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ [12:35:12] Deleting inventory...│ │
│ │ Progress: 5,234/8,901 items    │ │
│ │ ✓ Products (1,234)             │ │
│ │ ✓ Warehouses (5)               │ │
│ │ ...                            │ │
│ └─────────────────────────────────┘ │
│                                     │
│          [Cancel] (disabled)        │
└─────────────────────────────────────┘
```

## 🍞 Toast Notifications

### Success Toast (Desktop)
```
┌─────────────────────────────────────────┐
│ ✅ Deletion initiated                   │
│                                         │
│ Data will be permanently removed        │
│ after 7 days unless restored.           │
│                                         │
│                    [Restore] [Dismiss] │
└─────────────────────────────────────────┘
```

### Success Toast (Mobile)
```
┌─────────────────────────────────┐
│ ✅ Deletion initiated           │
│                                 │
│ Data will be removed after      │
│ 7 days unless restored.         │
│                                 │
│        [Restore] [Dismiss]      │
└─────────────────────────────────┘
```

### Undo Toast (Grace Period)
```
┌─────────────────────────────────────────┐
│ ⏰ Restore Available                    │
│                                         │
│ Restore available for 7 days —         │
│ 6 days 23 hours 45 minutes remaining    │
│                                         │
│                    [Restore] [Dismiss] │
└─────────────────────────────────────────┘
```

## 🔒 Global Lock Banner

### During Deletion Process
```
┌─────────────────────────────────────────────────────────────┐
│ 🔒 Organization Deletion in Progress                       │
│                                                             │
│ Some admin features are temporarily unavailable while      │
│ deletion is in progress. This may take several minutes.    │
│                                                             │
│ Progress: 75% - Currently deleting inventory...             │
│                                                             │
│ [View Details]                                             │
└─────────────────────────────────────────────────────────────┘
```

## 📐 Spacing and Layout Rules

### Desktop (1440px+)
- Modal padding: 32px
- Button height: 40px
- Input height: 44px
- Gap between sections: 24px
- Button gap: 16px

### Laptop (1024px)
- Modal padding: 24px
- Button height: 44px
- Input height: 48px
- Gap between sections: 20px
- Button gap: 12px

### Tablet (768px)
- Modal padding: 20px
- Button height: 48px
- Input height: 52px
- Gap between sections: 16px
- Button gap: 12px

### Mobile (375px)
- Modal padding: 16px
- Button height: 52px
- Input height: 56px
- Gap between sections: 12px
- Button gap: 8px

## 🎨 Visual Hierarchy

### Typography Scale
- Modal Title: 24px, Semibold
- Section Headers: 18px, Medium
- Body Text: 16px, Regular
- Small Text: 14px, Regular
- Code/Confirmation: 14px, Monospace

### Color Usage
- Primary Actions: Blue (#4285F4)
- Danger Actions: Red (#D32F2F)
- Warning States: Yellow (#FFA726)
- Success States: Green (#66BB6A)
- Neutral Text: Gray (#212121)
- Secondary Text: Gray (#757575)
- Borders: Gray (#E0E0E0)

### Iconography
- Warning: ⚠️ (24px)
- Success: ✅ (24px)
- Error: ❌ (24px)
- Lock: 🔒 (24px)
- Progress: 🔄 (24px)
- Backup: 📦 (24px)
- Google: 🔍 (18px)
