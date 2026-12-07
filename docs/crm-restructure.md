# CRM restructure: teams, roles and a clearer layout

The plan for reorganising the admin at home.indianhairworld.com (`admin/`) and the Laravel backend behind it (`backend/`).

## Goal

Every person who opens the CRM should see only the work that belongs to them, grouped the way the business is organised. They should find any screen within two clicks.

## Problems today

- The sidebar has 15 top-level items in no particular order. Orders and Products are long folders, while Blogs, Media, Pages and Transformations sit loose next to each other.
- One Settings page mixes 5 unrelated jobs, and one Save button sends all of them:
  - sale banner (sales)
  - out-of-stock visibility (products)
  - festival theme and Christmas effects (design)
  - tracking code (SEO)

  As a result, saving one part can overwrite another person's changes. The Transformations gallery is also sent back every time.
- The dashboard downloads every order, product, customer and coupon just to show four totals. It doesn't say what needs doing today.
- There is no Users page and no teams. Every staff login (admin, master, manager, system) can do everything.

## 1. Sections (sidebar)

| Section | Pages |
|---|---|
| Dashboard | Overview of what needs attention, by area |
| Sales & Leads | Leads, Appointments, Coupons, Sale banner |
| Orders | All orders, To process, Out for delivery, Shipped, Delivered, Returns |
| Finance | Payments, Refunds |
| Products | All products, Add product, Stock, Categories, Brands, Colours, Sizes, Shop display |
| SEO & Content | Pages & SEO, Blog, Product reviews, Google reviews, Tracking code |
| Design | Website theme (festival + Christmas), Transformations, Media library, Mobile app |
| Administration | Users & roles |

Notes on the sidebar:
- Section headings are always visible. Sections with many pages can be collapsed, and each one remembers whether it was open.
- Badges stay: new leads and appointments to confirm.
- A page outside your areas doesn't appear in the menu. If you open its address directly, you see a short "You don't have access" screen with the name of your role.

## 2. Settings split into focused pages

Each page saves only its own keys, so teams can no longer overwrite each other.

| New page | Keys it saves | Area |
|---|---|---|
| `/sale-banner` | `sale_label`, `sale_banner_text`, `sale_badge_color` | sales |
| `/shop-display` | `hide_out_of_stock` | products |
| `/website-theme` | `festival_theme` (includes Christmas), `festival_theme_library` | design |
| `/tracking-code` | `site_head_code`, `site_body_start_code`, `site_body_end_code` | seo |

`/settings` becomes a short index that links to the pages you can open, so old bookmarks still work. The backend `update_settings` refuses keys outside the caller's areas.

## 3. Roles

| Role (`users.role`) | Shown as | Areas |
|---|---|---|
| `super_admin` | Super Admin | everything, including Users & roles |
| `master`, `system`, `admin` (existing) | Super Admin | same as `super_admin`, so nobody loses access on deploy |
| `manager` (existing) | Manager | everything except Users & roles |
| `sales` | Sales & Leads team | sales, orders |
| `seo` | SEO & Content team | seo |
| `design` | Design team | design |
| `finance` | Finance team | finance, orders |
| `operations` | Orders & Stock team | orders, products |

The Media library is shared by the seo, design and products areas, because blog posts, the theme and products all need images. Read-only catalogue lists (products, categories, brands, colours, sizes, order statuses) are open to any staff login. They are already public on the website, and several teams' pages use them.

The role list lives in two places, which must be kept in step:
- `backend/app/Support/StaffRoles.php`
- `admin/components/permissions.js`

## 4. Enforcement (backend, the real security)

- **`staff.area:<a>,<b>` middleware** (`EnsureStaffArea`) passes when the login's role covers any listed area. With no area given, any staff login passes.
- **Everything else** stays behind the existing `admin.role` middleware (Super Admin and Manager only). It now also accepts `super_admin`. A route nobody opened up is therefore restricted by default.
- **Service tokens:** `customer`, `guest`, `webapp` and `mobapp` are never staff.
- **CRM sign-in** accepts staff roles only.
- **On every load,** the CRM checks the login again (`validate_token`), so role changes apply without waiting for a re-login.
- **Users API** (Super Admin only):

  | Route | What it does |
  |---|---|
  | `GET /staff_users` | Lists staff with their role, status and last activity, plus the list of roles. |
  | `POST /staff_users` | Creates a login: name, email, mobile, role, password (minimum 8 characters, stored hashed). |
  | `POST /staff_users/{id}` | Edits name, email, mobile or role; activates or deactivates; optionally sets a new password. |

  The Users API has these safety rules:
  - You can't change your own role or deactivate yourself.
  - The last active Super Admin can't be removed.
  - An email already used by a customer account can't become a staff login.
  - Changing someone's role or password, or deactivating them, signs them out everywhere (their tokens are deleted).
  - Customers never appear in the list.

## 5. Dashboard

There is one request, `GET /crm_dashboard`, and the backend returns only the blocks the role may see.

| Block | Shows |
|---|---|
| Needs attention | New leads; appointments to confirm; new orders; orders to dispatch; return requests; reviews awaiting approval; out-of-stock products. Each tile links to its page. |
| Today | Today's visits (sales); today's sales total and order count (finance); the theme that's live (design). |
| Recent orders | Last 6 (orders, finance). |
| Shortcuts | One card per section, listing that section's pages. |

Each figure is computed on its own. If one query fails, that tile shows "–" instead of breaking the page.

## Not in this step (follow-ups)

- **Done:** the CRM's own server routes now require a staff login (`admin/utils/requireStaff.js`, which checks the token with Laravel's `validate_token` on every call):
  - `admin/pages/api/send-email.js` needs the sales area.
  - `admin/pages/api/ai/festival-theme.js` needs the design area.
- **The Gmail app password is written into `send-email.js`** (and is in git history). It should be replaced with a new one kept in an environment variable, and the old one revoked.
- **`/mark_refund_completed/{id}`** (Refunds page) has no backend route.
- **The old `UserController` `update_user`** saves passwords without hashing them. It is no longer used by the CRM and should be removed.
- **Per-action permissions** within an area (for example, a finance user who can view orders but not change their status). Areas are whole for now.

## Deploy

**Backend**, by manual upload:
- Upload the new files: `StaffRoles`, `EnsureStaffArea`, `StaffUserController`, `CrmDashboardController`.
- Replace `Kernel.php`, `EnsureAdminRole.php`, `SettingsController.php`, `routes/api.php` and `routes/ecom_api.php`.
- No SQL is needed, because `users.role` is already free text.

**CRM:** push, then redeploy home.

**Order:** backend first. The new CRM needs `/crm_dashboard` and `/staff_users`.
