import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  Users,
  Mail,
  Radio,
  Calendar,
  Ticket,
  Megaphone,
  ShoppingBag,
  Package,
  Truck,
  CheckCircle2,
  RotateCcw,
  IndianRupee,
  CreditCard,
  Box,
  Plus,
  Layers,
  Tag,
  Palette,
  Ruler,
  Settings,
  Search,
  FileText,
  Star,
  Globe,
  Code2,
  Sparkles,
  Image as ImageIcon,
  Smartphone,
  Shield,
  Activity,
  LogOut,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Bell,
  RefreshCw,
  Sun,
  Moon,
  Command,
  AlertTriangle,
  BarChart3,
  ArrowRight,
  X,
  Clock,
  Snowflake,
  Menu,
  Check,
  ExternalLink,
  SlidersHorizontal,
  UserPlus,
  Send
} from 'lucide-react';

// ============================================================================
// DATA: EXACT INDIANHAIRWORLD CRM DATA
// ============================================================================

const SIDEBAR_GROUPS = [
  {
    id: 'sales',
    label: 'Sales & Leads',
    icon: TrendingUp,
    defaultOpen: true,
    items: [
      { id: 'leads', label: 'Leads', icon: Users, badge: '99+', badgeTone: 'blue' },
      { id: 'enquiries', label: 'Enquiries', icon: Mail, badge: '1', badgeTone: 'emerald' },
      { id: 'live-queue', label: 'Live queue', icon: Radio },
      { id: 'appointments', label: 'Appointments', icon: Calendar, badge: '1', badgeTone: 'amber' },
      { id: 'coupons', label: 'Coupons', icon: Ticket },
      { id: 'sale-banner', label: 'Sale banner', icon: Megaphone },
    ],
  },
  {
    id: 'orders',
    label: 'Orders',
    icon: ShoppingBag,
    defaultOpen: true,
    items: [
      { id: 'all-orders', label: 'All orders', icon: Package },
      { id: 'to-process', label: 'To process', icon: Clock },
      { id: 'out-for-delivery', label: 'Out for delivery', icon: Truck },
      { id: 'shipped', label: 'Shipped', icon: Send },
      { id: 'delivered', label: 'Delivered', icon: CheckCircle2 },
      { id: 'returns', label: 'Returns', icon: RotateCcw },
    ],
  },
  {
    id: 'finance',
    label: 'Finance',
    icon: IndianRupee,
    defaultOpen: false,
    items: [
      { id: 'payments', label: 'Payments', icon: CreditCard },
      { id: 'refunds', label: 'Refunds', icon: RotateCcw },
    ],
  },
  {
    id: 'products',
    label: 'Products',
    icon: Box,
    defaultOpen: false,
    items: [
      { id: 'all-products', label: 'All products', icon: Package },
      { id: 'add-product', label: 'Add product', icon: Plus },
      { id: 'stock', label: 'Stock', icon: BarChart3 },
      { id: 'categories', label: 'Categories', icon: Layers },
      { id: 'brands', label: 'Brands', icon: Tag },
      { id: 'colours', label: 'Colours', icon: Palette },
      { id: 'sizes', label: 'Sizes', icon: Ruler },
      { id: 'shop-settings', label: 'Shop settings', icon: Settings },
    ],
  },
  {
    id: 'seo',
    label: 'SEO & Content',
    icon: Globe,
    defaultOpen: false,
    items: [
      { id: 'pages-seo', label: 'Pages & SEO', icon: FileText },
      { id: 'blog', label: 'Blog', icon: FileText },
      { id: 'product-reviews', label: 'Product reviews', icon: Star },
      { id: 'google-reviews', label: 'Google reviews', icon: Star },
      { id: 'tracking-code', label: 'Tracking code', icon: Code2 },
    ],
  },
  {
    id: 'design',
    label: 'Design',
    icon: Sparkles,
    defaultOpen: false,
    items: [
      { id: 'website-theme', label: 'Website theme', icon: Palette },
      { id: 'transformations', label: 'Transformations', icon: Sparkles },
      { id: 'media-library', label: 'Media library', icon: ImageIcon },
      { id: 'mobile-app', label: 'Mobile app', icon: Smartphone },
    ],
  },
  {
    id: 'admin',
    label: 'Administration',
    icon: Shield,
    defaultOpen: false,
    items: [
      { id: 'users-roles', label: 'Users & roles', icon: Users },
      { id: 'activity-log', label: 'Activity log', icon: Activity },
    ],
  },
];

const INITIAL_ATTENTION_CARDS = [
  {
    id: 'new-leads',
    count: 903,
    title: 'New leads',
    subtitle: 'not opened yet',
    category: 'Sales',
    urgent: true,
    tone: 'blue',
    borderBeam: true,
    actionLabel: 'Assign',
    icon: Users,
    detail: '903 incoming website & Meta ad leads awaiting first contact or counsellor assignment.',
  },
  {
    id: 'enquiries',
    count: 1,
    title: 'Enquiries',
    subtitle: 'new from the website',
    category: 'Sales',
    urgent: false,
    tone: 'emerald',
    borderBeam: false,
    actionLabel: 'Reply',
    icon: Mail,
    detail: '1 new hair patch consultation enquiry submitted via indianhairworld.com.',
  },
  {
    id: 'appointments',
    count: 1,
    title: 'Appointments',
    subtitle: 'to confirm',
    category: 'Sales',
    urgent: true,
    tone: 'amber',
    borderBeam: false,
    actionLabel: 'Confirm',
    icon: Calendar,
    detail: '1 clinic visit booking pending Super Admin confirmation & SMS reminder.',
  },
  {
    id: 'new-orders',
    count: 0,
    title: 'New orders',
    subtitle: 'just placed',
    category: 'Operations',
    urgent: false,
    tone: 'slate',
    borderBeam: false,
    actionLabel: 'View',
    icon: ShoppingBag,
    detail: 'All newly placed orders have been acknowledged.',
  },
  {
    id: 'to-dispatch',
    count: 1,
    title: 'To dispatch',
    subtitle: 'assign a courier',
    category: 'Operations',
    urgent: false,
    tone: 'orange',
    borderBeam: false,
    actionLabel: 'Assign Courier',
    icon: Package,
    detail: 'Order #1134 (Aarti Sawant · ₹750) is packed and waiting for courier pickup.',
  },
  {
    id: 'returns',
    count: 0,
    title: 'Returns',
    subtitle: 'requested',
    category: 'Operations',
    urgent: false,
    tone: 'slate',
    borderBeam: false,
    actionLabel: 'Inspect',
    icon: RotateCcw,
    detail: 'No pending return or exchange requests.',
  },
  {
    id: 'reviews',
    count: 3,
    title: 'Reviews',
    subtitle: 'to approve',
    category: 'Sales',
    urgent: false,
    tone: 'gold',
    borderBeam: false,
    actionLabel: 'Approve',
    icon: Star,
    detail: '3 verified customer product reviews awaiting moderation before going live.',
  },
  {
    id: 'out-of-stock',
    count: 4,
    title: 'Out of stock',
    subtitle: 'products',
    category: 'Inventory',
    urgent: true,
    tone: 'rose',
    borderBeam: true,
    actionLabel: 'Restock',
    icon: AlertTriangle,
    detail: '4 popular hair patch SKUs (Swiss Lace 1B, Ultra-Thin Skin) are currently at 0 stock.',
  },
  {
    id: 'low-stock',
    count: 1,
    title: 'Low stock',
    subtitle: '5 or fewer left',
    category: 'Inventory',
    urgent: false,
    tone: 'amber',
    borderBeam: false,
    actionLabel: 'Reorder',
    icon: BarChart3,
    detail: '1 SKU (Silk Base Topper 4x4 Natural Black) has only 3 units remaining.',
  },
];

const INITIAL_ORDERS = [
  {
    id: '#1134',
    customer: 'Aarti Sawant',
    status: 'Processing',
    amount: 750,
    date: '07 Dec',
    payment: 'Paid · UPI',
    product: 'C-22 Solvent & Ultra Hold Tape Kit',
    city: 'Mumbai, MH',
  },
  {
    id: '#1133',
    customer: 'Amit Negi',
    status: 'Delivered',
    amount: 6019,
    date: '11 Nov',
    payment: 'Paid · Card',
    product: 'Front Lace Hair Patch (1B Natural)',
    city: 'Dehradun, UK',
  },
  {
    id: '#1132',
    customer: 'Sai',
    status: 'Delivered',
    amount: 11019,
    date: '08 Nov',
    payment: 'Paid · UPI',
    product: '0.03mm Ultra-Thin Mirage Skin System',
    city: 'Hyderabad, TS',
  },
  {
    id: '#1131',
    customer: 'SHEIKH GULAM',
    status: 'Delivered',
    amount: 7019,
    date: '06 Nov',
    payment: 'Paid · NetBanking',
    product: 'Australian Swiss Lace Patch (Medium)',
    city: 'Kolkata, WB',
  },
  {
    id: '#1130',
    customer: 'Shaikh taj',
    status: 'Delivered',
    amount: 819,
    date: '06 Nov',
    payment: 'Paid · UPI',
    product: 'Walker Tape No-Shine & Scalp Protector',
    city: 'Pune, MH',
  },
  {
    id: '#1129',
    customer: 'Shaikh taj',
    status: 'Delivered',
    amount: 13019,
    date: '04 Nov',
    payment: 'Paid · Card',
    product: 'Full Lace Virgin Remy System (Custom)',
    city: 'Pune, MH',
  },
];

const SALES_SERIES = {
  Today: {
    total: 0,
    orders: 0,
    points: [
      { label: '9 AM', value: 0, orders: 0 },
      { label: '11 AM', value: 0, orders: 0 },
      { label: '1 PM', value: 0, orders: 0 },
      { label: '3 PM', value: 0, orders: 0 },
      { label: '5 PM', value: 0, orders: 0 },
      { label: '7 PM', value: 0, orders: 0 },
    ],
  },
  'This Month': {
    total: 750,
    orders: 1,
    points: [
      { label: '01 Dec', value: 0, orders: 0 },
      { label: '03 Dec', value: 0, orders: 0 },
      { label: '05 Dec', value: 0, orders: 0 },
      { label: '07 Dec', value: 750, orders: 1 },
      { label: '08 Dec', value: 750, orders: 0 },
      { label: '09 Dec', value: 750, orders: 0 },
    ],
  },
  'Nov–Dec': {
    total: 38845,
    orders: 6,
    points: [
      { label: '04 Nov', value: 13019, orders: 1 },
      { label: '06 Nov', value: 7838, orders: 2 },
      { label: '08 Nov', value: 11019, orders: 1 },
      { label: '11 Nov', value: 6019, orders: 1 },
      { label: '25 Nov', value: 2400, orders: 0 },
      { label: '07 Dec', value: 750, orders: 1 },
    ],
  },
};

const FESTIVAL_THEMES = [
  { id: 'Christmas', label: 'Christmas', color: '#0099FF', emoji: '❄️' },
  { id: 'Diwali', label: 'Diwali', color: '#F59E0B', emoji: '🪔' },
  { id: 'New Year', label: 'New Year', color: '#8B5CF6', emoji: '✨' },
  { id: 'Classic', label: 'Classic', color: '#64748B', emoji: '◼️' },
];

// ============================================================================
// UTILITY: ANIMATED NUMBER TICKER (Magic UI Style)
// ============================================================================

function NumberTicker({ value, prefix = '', triggerKey = 0 }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let start = null;
    let raf;
    const duration = 900;

    const step = (ts) => {
      if (!start) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setDisplay(Math.round(value * eased));
      if (progress < 1) raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, triggerKey]);

  return (
    <span className="tabular-nums">
      {prefix}
      {display.toLocaleString('en-IN')}
    </span>
  );
}

// ============================================================================
// COMPONENT: ACETERNITY SPOTLIGHT CARD (Mouse-tracking Radial Glow)
// ============================================================================

function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(0, 153, 255, 0.14)',
  borderBeam = false,
  beamColor = '#0099FF',
  isDark = true,
  onClick,
}) {
  const cardRef = useRef(null);
  const [coords, setCoords] = useState({ x: 0, y: 0, active: false });

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setCoords({ x: e.clientX - rect.left, y: e.clientY - rect.top, active: true });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setCoords((c) => ({ ...c, active: false }))}
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl transition-all duration-300 ${
        borderBeam ? 'p-[1.5px]' : ''
      } ${className}`}
    >
      {/* Magic UI Rotating Border Beam */}
      {borderBeam && (
        <div
          className="animate-beam-spin pointer-events-none absolute -inset-[120%] opacity-80"
          style={{
            background: `conic-gradient(from 0deg, transparent 0deg, transparent 280deg, ${beamColor} 325deg, transparent 360deg)`,
          }}
        />
      )}

      {/* Inner Surface */}
      <div
        className={`relative z-10 h-full w-full overflow-hidden rounded-[15px] border transition-colors duration-300 ${
          isDark
            ? 'border-white/10 bg-[#0c1018]/85 backdrop-blur-xl'
            : 'border-slate-200/90 bg-white shadow-sm'
        }`}
      >
        {/* Mouse-following Spotlight */}
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: coords.active ? 1 : 0,
            background: `radial-gradient(280px circle at ${coords.x}px ${coords.y}px, ${spotlightColor}, transparent 75%)`,
          }}
        />
        <div className="relative z-10 h-full">{children}</div>
      </div>
    </div>
  );
}

// ============================================================================
// COMPONENT: INTERACTIVE SVG AREA CHART (Website Sales)
// ============================================================================

function SalesAreaChart({ points, isDark }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const width = 560;
  const height = 170;
  const padX = 28;
  const padY = 22;

  const maxVal = Math.max(...points.map((p) => p.value), 1000);

  const coords = points.map((pt, i) => {
    const x = padX + (i / Math.max(points.length - 1, 1)) * (width - padX * 2);
    const y = height - padY - (pt.value / maxVal) * (height - padY * 2);
    return { ...pt, x, y };
  });

  // Smooth cubic bezier path
  const linePath = coords.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`;
    const prev = arr[i - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${height - padY} L ${
    coords[0].x
  } ${height - padY} Z`;

  return (
    <div className="relative mt-4 w-full select-none">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full overflow-visible">
        <defs>
          <linearGradient id="ihwSalesFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0099FF" stopOpacity={isDark ? '0.38' : '0.26'} />
            <stop offset="100%" stopColor="#0099FF" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal subtle grid lines */}
        {[0.25, 0.5, 0.75, 1].map((ratio, idx) => {
          const y = height - padY - ratio * (height - padY * 2);
          return (
            <line
              key={idx}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)'}
              strokeDasharray="4 4"
            />
          );
        })}

        {/* Area Fill */}
        <path d={areaPath} fill="url(#ihwSalesFill)" />

        {/* Glowing Line Stroke */}
        <path
          d={linePath}
          fill="none"
          stroke="#0099FF"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="drop-shadow-[0_0_8px_rgba(0,153,255,0.6)]"
        />

        {/* Hover Crosshair & Interactive Hit Targets */}
        {coords.map((pt, i) => {
          const isHovered = hoverIdx === i;
          return (
            <g key={i} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)}>
              {isHovered && (
                <line
                  x1={pt.x}
                  x2={pt.x}
                  y1={padY - 6}
                  y2={height - padY}
                  stroke="#0099FF"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.7"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 6 : 3.5}
                fill={isHovered ? '#0099FF' : isDark ? '#0c1018' : '#ffffff'}
                stroke="#0099FF"
                strokeWidth="2.2"
                className="transition-all duration-150"
              />
              {/* X-axis label */}
              <text
                x={pt.x}
                y={height - 4}
                textAnchor="middle"
                className={`text-[10px] font-medium ${
                  isDark ? 'fill-slate-400' : 'fill-slate-500'
                }`}
              >
                {pt.label}
              </text>
              {/* Invisible wide hover column */}
              <rect
                x={pt.x - 36}
                y={0}
                width={72}
                height={height}
                fill="transparent"
                className="cursor-pointer"
              />
            </g>
          );
        })}
      </svg>

      {/* Floating Tooltip */}
      {hoverIdx !== null && coords[hoverIdx] && (
        <div
          className={`pointer-events-none absolute top-1 z-20 -translate-x-1/2 rounded-xl border px-3 py-2 text-xs shadow-xl backdrop-blur-md transition-all ${
            isDark
              ? 'border-white/15 bg-[#090d14]/95 text-white'
              : 'border-slate-200 bg-white/95 text-slate-900'
          }`}
          style={{ left: `${(coords[hoverIdx].x / width) * 100}%` }}
        >
          <div className="font-semibold text-[#0099FF]">{coords[hoverIdx].label}</div>
          <div className="mt-0.5 font-mono text-sm font-bold tabular-nums">
            ₹{coords[hoverIdx].value.toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-slate-400">
            {coords[hoverIdx].orders} {coords[hoverIdx].orders === 1 ? 'order' : 'orders'}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MAIN APPLICATION: INDIANHAIRWORLD CRM DASHBOARD
// ============================================================================

export default function App() {
  // Theme & Layout State
  const [isDark, setIsDark] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState({ sales: true, orders: true });
  const [activeNav, setActiveNav] = useState('dashboard');

  // Interactive Data State
  const [refreshKey, setRefreshKey] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [attentionFilter, setAttentionFilter] = useState('All');
  const [salesTab, setSalesTab] = useState('Nov–Dec');
  const [orders, setOrders] = useState(INITIAL_ORDERS);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('All');

  // Festival Theme Studio State
  const [activeTheme, setActiveTheme] = useState('Christmas');
  const [christmasEffectsOn, setChristmasEffectsOn] = useState(true);

  // Today's Visits State (starts empty like the CRM screenshot, can add walk-ins!)
  const [todayVisits, setTodayVisits] = useState([]);
  const [isVisitModalOpen, setIsVisitModalOpen] = useState(false);
  const [visitName, setVisitName] = useState('');
  const [visitService, setVisitService] = useState('Hair Patch Trial');
  const [visitTime, setVisitTime] = useState('6:30 PM');

  // Drawers, Popovers & Modals
  const [isCmdOpen, setIsCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedAttention, setSelectedAttention] = useState(null);

  // Sonner-style Stacked Toasts
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((title, description = '', tone = 'blue') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  // Keyboard shortcut: Cmd+K / Ctrl+K for Command Palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCmdOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsCmdOpen(false);
        setSelectedOrder(null);
        setSelectedAttention(null);
        setIsVisitModalOpen(false);
        setIsNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Trigger Refresh animation + Number re-tick
  const handleRefresh = () => {
    setIsRefreshing(true);
    setRefreshKey((k) => k + 1);
    setTimeout(() => {
      setIsRefreshing(false);
      addToast('Dashboard Synced', 'All 903 leads, orders & inventory metrics are up to date.', 'emerald');
    }, 650);
  };

  // Filtered Attention Cards
  const filteredAttention = useMemo(() => {
    if (attentionFilter === 'All') return INITIAL_ATTENTION_CARDS;
    if (attentionFilter === 'Urgent') return INITIAL_ATTENTION_CARDS.filter((c) => c.urgent);
    return INITIAL_ATTENTION_CARDS.filter((c) => c.category === attentionFilter);
  }, [attentionFilter]);

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      const matchesStatus = orderStatusFilter === 'All' || ord.status === orderStatusFilter;
      const q = orderSearch.toLowerCase().trim();
      const matchesQuery =
        !q ||
        ord.customer.toLowerCase().includes(q) ||
        ord.id.toLowerCase().includes(q) ||
        ord.product.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  // Update Order Status from Slide-Over Inspector
  const handleUpdateOrderStatus = (orderId, newStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );
    setSelectedOrder((prev) => (prev && prev.id === orderId ? { ...prev, status: newStatus } : prev));
    addToast(`Order ${orderId} Updated`, `Status changed to ${newStatus}.`, 'emerald');
  };

  // Add Walk-in Visit to Today's Visits
  const handleAddVisit = (e) => {
    e.preventDefault();
    if (!visitName.trim()) return;
    const newVisit = {
      id: Date.now(),
      name: visitName.trim(),
      service: visitService,
      time: visitTime,
      status: 'Confirmed',
    };
    setTodayVisits((prev) => [newVisit, ...prev]);
    setVisitName('');
    setIsVisitModalOpen(false);
    addToast('Walk-in Slot Booked', `${newVisit.name} · ${newVisit.service} at ${newVisit.time}`, 'emerald');
  };

  // Tone helper for Needs Attention badges
  const getToneStyles = (tone) => {
    const map = {
      blue: isDark
        ? 'bg-[#0099FF]/15 text-[#0099FF] border-[#0099FF]/30'
        : 'bg-sky-50 text-sky-600 border-sky-200',
      emerald: isDark
        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
        : 'bg-emerald-50 text-emerald-600 border-emerald-200',
      amber: isDark
        ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
        : 'bg-amber-50 text-amber-600 border-amber-200',
      orange: isDark
        ? 'bg-orange-500/15 text-orange-400 border-orange-500/30'
        : 'bg-orange-50 text-orange-600 border-orange-200',
      gold: isDark
        ? 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30'
        : 'bg-yellow-50 text-yellow-600 border-yellow-200',
      rose: isDark
        ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
        : 'bg-rose-50 text-rose-600 border-rose-200',
      slate: isDark
        ? 'bg-slate-500/15 text-slate-400 border-slate-500/20'
        : 'bg-slate-100 text-slate-500 border-slate-200',
    };
    return map[tone] || map.slate;
  };

  // Active section label for Breadcrumb & Quick-View banner
  const activeNavLabel = useMemo(() => {
    if (activeNav === 'dashboard') return 'Dashboard';
    for (const g of SIDEBAR_GROUPS) {
      const found = g.items.find((i) => i.id === activeNav);
      if (found) return found.label;
    }
    return 'Dashboard';
  }, [activeNav]);

  // Sidebar Content (shared between desktop and mobile drawer)
  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div
        className={`flex h-16 items-center justify-between border-b px-4 ${
          isDark ? 'border-white/10' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0099FF] to-sky-700 text-xs font-black tracking-tight text-white shadow-[0_0_20px_rgba(0,153,255,0.45)]">
            IHW
          </div>
          {(!sidebarCollapsed || isMobile) && (
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight">IndianHairWorld</div>
              <span className="inline-flex items-center rounded-md bg-[#0099FF]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#0099FF]">
                CRM
              </span>
            </div>
          )}
        </div>
        {!isMobile && (
          <button
            onClick={() => setSidebarCollapsed((c) => !c)}
            className={`rounded-lg p-1.5 transition-colors ${
              isDark
                ? 'text-slate-400 hover:bg-white/10 hover:text-white'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            }`}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
        {isMobile && (
          <button
            onClick={() => setMobileSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation Scroll Area */}
      <div className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
        {/* Primary Dashboard Item */}
        <button
          onClick={() => {
            setActiveNav('dashboard');
            setMobileSidebarOpen(false);
          }}
          className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-200 ${
            activeNav === 'dashboard'
              ? 'bg-gradient-to-r from-[#0099FF] to-sky-500 text-white shadow-[0_6px_24px_rgba(0,153,255,0.35)]'
              : isDark
              ? 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <LayoutDashboard className="h-4 w-4 shrink-0" />
          {(!sidebarCollapsed || isMobile) && <span>Dashboard</span>}
        </button>

        {/* Accordion Groups */}
        {SIDEBAR_GROUPS.map((group) => {
          const GroupIcon = group.icon;
          const isOpen = !!openGroups[group.id];

          return (
            <div key={group.id} className="pt-1">
              <button
                onClick={() => {
                  if (sidebarCollapsed && !isMobile) {
                    setSidebarCollapsed(false);
                    setOpenGroups((prev) => ({ ...prev, [group.id]: true }));
                  } else {
                    setOpenGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }));
                  }
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold uppercase tracking-wider transition-colors ${
                  isDark
                    ? 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <GroupIcon className="h-4 w-4 shrink-0 text-[#0099FF]" />
                  {(!sidebarCollapsed || isMobile) && <span>{group.label}</span>}
                </span>
                {(!sidebarCollapsed || isMobile) &&
                  (isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 opacity-70" />
                  ))}
              </button>

              {isOpen && (!sidebarCollapsed || isMobile) && (
                <div
                  className={`ml-3.5 mt-1 space-y-0.5 border-l pl-2.5 ${
                    isDark ? 'border-white/10' : 'border-slate-200'
                  }`}
                >
                  {group.items.map((item) => {
                    const ItemIcon = item.icon;
                    const isActive = activeNav === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setActiveNav(item.id);
                          setMobileSidebarOpen(false);
                          addToast(`Opened ${item.label}`, `Switched workspace to ${group.label} → ${item.label}`);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-all ${
                          isActive
                            ? isDark
                              ? 'bg-[#0099FF]/15 text-[#0099FF]'
                              : 'bg-sky-50 text-sky-600'
                            : isDark
                            ? 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <ItemIcon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge && (
                          <span
                            className={`ml-2 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                              item.badgeTone === 'blue'
                                ? 'animate-pulse bg-[#0099FF] text-white'
                                : item.badgeTone === 'emerald'
                                ? 'bg-emerald-500 text-white'
                                : 'bg-amber-400 text-slate-950'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer: Super Admin Profile */}
      <div
        className={`border-t p-3 ${isDark ? 'border-white/10' : 'border-slate-200'}`}
      >
        <div
          className={`flex items-center gap-3 rounded-xl p-2 ${
            isDark ? 'bg-white/[0.04]' : 'bg-slate-100/80'
          }`}
        >
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0099FF] text-xs font-bold text-white">
            A
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#0c1018] bg-emerald-400" />
          </div>
          {(!sidebarCollapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-bold">Admin</div>
              <div className="truncate text-[11px] text-slate-400">Super Admin</div>
            </div>
          )}
        </div>
        {(!sidebarCollapsed || isMobile) && (
          <button
            onClick={() => addToast('Signed Out', 'Session locked safely for Super Admin.', 'amber')}
            className={`mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
              isDark
                ? 'text-slate-400 hover:bg-rose-500/10 hover:text-rose-400'
                : 'text-slate-600 hover:bg-rose-50 hover:text-rose-600'
            }`}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div
      className={`relative min-h-screen w-full transition-colors duration-300 ${
        isDark ? 'bg-[#07090e] text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* ====================================================================
          CUSTOM KEYFRAMES (Magic UI Border Beam, Shimmer, Snowfall)
         ==================================================================== */}
      <style>{`
        @keyframes beam-spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes shimmer-sweep {
          0% { transform: translateX(-120%) skewX(-18deg); }
          100% { transform: translateX(240%) skewX(-18deg); }
        }
        @keyframes snow-fall {
          0% { transform: translateY(-10px) translateX(0px); opacity: 0; }
          15% { opacity: 0.85; }
          85% { opacity: 0.85; }
          100% { transform: translateY(155px) translateX(12px); opacity: 0; }
        }
        .animate-beam-spin {
          animation: beam-spin 5.5s linear infinite;
        }
        .animate-shimmer-sweep {
          animation: shimmer-sweep 2.8s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        .snowflake {
          position: absolute;
          top: -8px;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.85);
          pointer-events: none;
          animation: snow-fall linear infinite;
        }
      `}</style>

      {/* ====================================================================
          ACETERNITY UI AMBIENT DOT-GRID & TOP RADIAL GLOW
         ==================================================================== */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isDark
              ? 'radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)'
              : 'radial-gradient(rgba(15,23,42,0.08) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
            maskImage: 'radial-gradient(ellipse 85% 65% at 50% 0%, #000 40%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 85% 65% at 50% 0%, #000 40%, transparent 100%)',
          }}
        />
        <div
          className="absolute -top-32 left-1/2 h-[380px] w-[780px] -translate-x-1/2 rounded-full blur-[120px]"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(0,153,255,0.16) 0%, rgba(0,153,255,0) 70%)'
              : 'radial-gradient(circle, rgba(0,153,255,0.1) 0%, rgba(0,153,255,0) 70%)',
          }}
        />
      </div>

      {/* ====================================================================
          APP SHELL: SIDEBAR + MAIN WORKSPACE
         ==================================================================== */}
      <div className="relative z-10 flex min-h-screen w-full">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`sticky top-0 hidden h-screen shrink-0 border-r backdrop-blur-2xl transition-all duration-300 lg:block ${
            sidebarCollapsed ? 'w-20' : 'w-64'
          } ${isDark ? 'border-white/10 bg-[#090c13]/90' : 'border-slate-200 bg-white/95'}`}
        >
          {renderSidebarContent(false)}
        </aside>

        {/* Mobile Drawer Sidebar */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <aside
              className={`relative z-10 h-full w-72 border-r ${
                isDark ? 'border-white/10 bg-[#090c13]' : 'border-slate-200 bg-white'
              }`}
            >
              {renderSidebarContent(true)}
            </aside>
          </div>
        )}

        {/* Right Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* ----------------------------------------------------------------
              TOP COMMAND HEADER (Sticky Blurred Glass)
             ---------------------------------------------------------------- */}
          <header
            className={`sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b px-4 backdrop-blur-xl sm:px-6 ${
              isDark
                ? 'border-white/10 bg-[#07090e]/80'
                : 'border-slate-200 bg-white/85'
            }`}
          >
            {/* Left: Mobile Menu + Breadcrumb */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileSidebarOpen(true)}
                className={`rounded-xl border p-2 lg:hidden ${
                  isDark
                    ? 'border-white/10 bg-white/5 text-slate-200'
                    : 'border-slate-200 bg-slate-100 text-slate-700'
                }`}
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                  INDIAN HAIR WORLD
                </div>
                <div className="text-sm font-bold sm:text-base">{activeNavLabel}</div>
              </div>
            </div>

            {/* Center: Interactive Global Command Search (Cmd+K) */}
            <button
              onClick={() => setIsCmdOpen(true)}
              className={`hidden max-w-md flex-1 items-center justify-between rounded-xl border px-3.5 py-2 text-xs transition-all md:flex ${
                isDark
                  ? 'border-white/10 bg-white/[0.04] text-slate-400 hover:border-[#0099FF]/50 hover:bg-white/[0.07]'
                  : 'border-slate-200 bg-slate-100/80 text-slate-500 hover:border-sky-400'
              }`}
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5 text-[#0099FF]" />
                <span>Search orders, 903 leads, products...</span>
              </span>
              <kbd
                className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                  isDark
                    ? 'border-white/15 bg-white/5 text-slate-300'
                    : 'border-slate-300 bg-white text-slate-600'
                }`}
              >
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>

            {/* Right: Live Sync, Refresh, Theme Toggle, Bell, Super Admin */}
            <div className="flex items-center gap-2">
              <div
                className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold xl:flex ${
                  isDark
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                }`}
              >
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                Live Sync
              </div>

              <button
                onClick={handleRefresh}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                  isDark
                    ? 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-[#0099FF]/50 hover:bg-white/[0.08]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-[#0099FF]' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              <button
                onClick={() => setIsDark((d) => !d)}
                aria-label="Toggle dark or light mode"
                className={`rounded-xl border p-2 transition-colors ${
                  isDark
                    ? 'border-white/10 bg-white/[0.04] text-amber-300 hover:bg-white/10'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {/* Notification Bell Popover */}
              <div className="relative">
                <button
                  onClick={() => setIsNotifOpen((o) => !o)}
                  className={`relative rounded-xl border p-2 transition-colors ${
                    isDark
                      ? 'border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/10'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Bell className="h-4 w-4" />
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-[#07090e]" />
                </button>

                {isNotifOpen && (
                  <div
                    className={`absolute right-0 mt-2 w-80 rounded-2xl border p-4 shadow-2xl backdrop-blur-2xl ${
                      isDark
                        ? 'border-white/15 bg-[#0c1018]/95 text-slate-100'
                        : 'border-slate-200 bg-white text-slate-900'
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#0099FF]">
                        Action Alerts (6)
                      </span>
                      <button
                        onClick={() => setIsNotifOpen(false)}
                        className="text-xs text-slate-400 hover:text-white"
                      >
                        Close
                      </button>
                    </div>
                    <div className="space-y-2.5 text-xs">
                      <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-2.5">
                        <div className="font-semibold text-emerald-400">1 New Website Enquiry</div>
                        <div className="mt-0.5 text-slate-400">Customer asked about Swiss Front Lace density.</div>
                      </div>
                      <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-2.5">
                        <div className="font-semibold text-amber-400">1 Appointment to Confirm</div>
                        <div className="mt-0.5 text-slate-400">Salt Lake Flagship clinic consultation slot.</div>
                      </div>
                      <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-2.5">
                        <div className="font-semibold text-rose-400">4 Out of Stock Products</div>
                        <div className="mt-0.5 text-slate-400">Immediate restock recommended for top SKUs.</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="hidden items-center gap-2 pl-1 sm:flex">
                <span
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    isDark ? 'bg-white/[0.06] text-slate-300' : 'bg-slate-200/70 text-slate-700'
                  }`}
                >
                  Super Admin
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0099FF] text-xs font-bold text-white shadow-[0_0_14px_rgba(0,153,255,0.4)]">
                  A
                </div>
              </div>
            </div>
          </header>

          {/* ----------------------------------------------------------------
              MAIN DASHBOARD WORKSPACE
             ---------------------------------------------------------------- */}
          <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 p-4 sm:p-6 lg:p-8">
            {/* Contextual Quick-View Banner when navigating away from Dashboard */}
            {activeNav !== 'dashboard' && (
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
                  isDark
                    ? 'border-[#0099FF]/30 bg-[#0099FF]/10 text-sky-200'
                    : 'border-sky-200 bg-sky-50 text-sky-900'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#0099FF]" />
                  <span>
                    Quick-Viewing <strong>{activeNavLabel}</strong> module — showing live synced overview below.
                  </span>
                </div>
                <button
                  onClick={() => setActiveNav('dashboard')}
                  className="font-semibold text-[#0099FF] underline-offset-2 hover:underline"
                >
                  Back to Main Dashboard
                </button>
              </div>
            )}

            {/* ==============================================================
                1. HERO GREETING & LIVE PULSE STRIP
               ============================================================== */}
            <section className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Good evening, Admin
                </h1>
                <p className="mt-1 text-sm text-slate-400">
                  Wednesday, 9 December · Super Admin
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => setIsVisitModalOpen(true)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-all ${
                    isDark
                      ? 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-[#0099FF]/50 hover:bg-white/[0.08]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5 text-[#0099FF]" />
                  New Appointment
                </button>

                <button
                  onClick={() =>
                    addToast('Add Product Studio', 'Opened quick SKU creation drawer for Hair Systems.')
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-all ${
                    isDark
                      ? 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-[#0099FF]/50 hover:bg-white/[0.08]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5 text-emerald-400" />
                  Add Product
                </button>

                {/* Magic UI Shimmer Button */}
                <button
                  onClick={() => setSelectedAttention(INITIAL_ATTENTION_CARDS[0])}
                  className="group relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#0099FF] via-sky-500 to-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_28px_rgba(0,153,255,0.4)] transition-transform hover:scale-[1.02]"
                >
                  <span className="animate-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
                  <span className="relative z-10">Open 903 Unread Leads</span>
                  <ArrowRight className="relative z-10 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </section>

            {/* ==============================================================
                2. "NEEDS ATTENTION" — INTERACTIVE BENTO ACTION MATRIX
               ============================================================== */}
            <section>
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                  NEEDS ATTENTION
                </div>

                {/* Filter Tabs */}
                <div
                  className={`inline-flex flex-wrap items-center gap-1 rounded-xl border p-1 ${
                    isDark ? 'border-white/10 bg-[#0c1018]/80' : 'border-slate-200 bg-white'
                  }`}
                >
                  {[
                    { id: 'All', label: 'All (9)' },
                    { id: 'Urgent', label: 'Urgent (3)' },
                    { id: 'Sales', label: 'Sales' },
                    { id: 'Operations', label: 'Operations' },
                    { id: 'Inventory', label: 'Inventory' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setAttentionFilter(tab.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                        attentionFilter === tab.id
                          ? 'bg-[#0099FF] text-white shadow-sm'
                          : isDark
                          ? 'text-slate-400 hover:text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {filteredAttention.map((card) => {
                  const Icon = card.icon;
                  const beamColor = card.tone === 'rose' ? '#F43F5E' : '#0099FF';
                  const spotColor =
                    card.tone === 'rose'
                      ? 'rgba(244, 63, 94, 0.16)'
                      : card.tone === 'amber' || card.tone === 'gold'
                      ? 'rgba(245, 158, 11, 0.15)'
                      : 'rgba(0, 153, 255, 0.15)';

                  return (
                    <SpotlightCard
                      key={card.id}
                      isDark={isDark}
                      borderBeam={card.borderBeam}
                      beamColor={beamColor}
                      spotlightColor={spotColor}
                      onClick={() => setSelectedAttention(card)}
                      className="group cursor-pointer"
                    >
                      <div className="flex items-start justify-between p-4">
                        <div className="flex items-start gap-3.5">
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${getToneStyles(
                              card.tone
                            )}`}
                          >
                            <Icon className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="text-2xl font-bold tracking-tight">
                              <NumberTicker value={card.count} triggerKey={refreshKey} />
                            </div>
                            <div className="mt-0.5 text-xs font-semibold">{card.title}</div>
                            <div className="text-[11px] text-slate-400">{card.subtitle}</div>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          <ChevronRight className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0099FF]" />
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold opacity-0 transition-opacity group-hover:opacity-100 ${getToneStyles(
                              card.tone
                            )}`}
                          >
                            {card.actionLabel}
                          </span>
                        </div>
                      </div>
                    </SpotlightCard>
                  );
                })}
              </div>
            </section>

            {/* ==============================================================
                3. MIDDLE ANALYTICS & LIVE OPERATIONS BENTO ROW
               ============================================================== */}
            <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {/* LEFT (SPAN 2): Website Sales & Revenue Velocity */}
              <SpotlightCard isDark={isDark} className="lg:col-span-2">
                <div className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0099FF]/15 text-[#0099FF]">
                        <TrendingUp className="h-4 w-4" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold">Website sales</h2>
                        <p className="text-xs text-slate-400">Revenue velocity & paid orders</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div
                        className={`inline-flex rounded-xl border p-0.5 ${
                          isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-slate-100'
                        }`}
                      >
                        {Object.keys(SALES_SERIES).map((tab) => (
                          <button
                            key={tab}
                            onClick={() => setSalesTab(tab)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                              salesTab === tab
                                ? 'bg-[#0099FF] text-white'
                                : isDark
                                ? 'text-slate-400 hover:text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {tab}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => addToast('Payments Ledger', 'Opened Finance → Payments report.')}
                        className="text-xs font-semibold text-[#0099FF] hover:underline"
                      >
                        Payments →
                      </button>
                    </div>
                  </div>

                  {/* KPI Row */}
                  <div className="mt-5 grid grid-cols-3 gap-4 border-b border-white/10 pb-4">
                    <div>
                      <div className="text-xs text-slate-400">Today</div>
                      <div className="mt-1 font-mono text-2xl font-bold">
                        <NumberTicker value={0} prefix="₹" triggerKey={refreshKey} />
                      </div>
                      <div className="text-[11px] text-slate-400">0 orders</div>
                    </div>
                    <div className="border-l border-white/10 pl-4">
                      <div className="text-xs text-slate-400">This month</div>
                      <div className="mt-1 font-mono text-2xl font-bold text-[#0099FF]">
                        <NumberTicker value={750} prefix="₹" triggerKey={refreshKey} />
                      </div>
                      <div className="text-[11px] text-slate-400">1 order</div>
                    </div>
                    <div className="border-l border-white/10 pl-4">
                      <div className="text-xs text-slate-400">Nov–Dec Total</div>
                      <div className="mt-1 font-mono text-2xl font-bold text-emerald-400">
                        <NumberTicker value={38845} prefix="₹" triggerKey={refreshKey} />
                      </div>
                      <div className="text-[11px] text-slate-400">6 orders</div>
                    </div>
                  </div>

                  {/* Interactive Area Chart */}
                  <SalesAreaChart points={SALES_SERIES[salesTab].points} isDark={isDark} />

                  <div className="mt-2 text-[11px] text-slate-400">
                    Excludes cancelled, failed and refunded orders.
                  </div>
                </div>
              </SpotlightCard>

              {/* RIGHT STACK (SPAN 1): Website Look + Today's Visits */}
              <div className="flex flex-col gap-5">
                {/* Website Look / Festival Theme Studio Card */}
                <SpotlightCard
                  isDark={isDark}
                  borderBeam={activeTheme === 'Christmas' && christmasEffectsOn}
                  beamColor="#8B5CF6"
                  spotlightColor="rgba(139, 92, 246, 0.16)"
                >
                  <div className="relative overflow-hidden p-5">
                    {/* Live Subtle Snowfall Overlay when Christmas effects are ON */}
                    {activeTheme === 'Christmas' && christmasEffectsOn && (
                      <div className="pointer-events-none absolute inset-0 overflow-hidden">
                        {[10, 24, 38, 52, 66, 78, 90].map((left, idx) => (
                          <span
                            key={idx}
                            className="snowflake"
                            style={{
                              left: `${left}%`,
                              width: `${3 + (idx % 3)}px`,
                              height: `${3 + (idx % 3)}px`,
                              animationDuration: `${4.2 + (idx % 3) * 1.4}s`,
                              animationDelay: `${idx * 0.55}s`,
                            }}
                          />
                        ))}
                      </div>
                    )}

                    <div className="relative z-10">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-sm font-bold">
                          <Sparkles className="h-4 w-4 text-[#0099FF]" />
                          <span>Website look</span>
                        </div>
                        <button
                          onClick={() => addToast('Website Theme Studio', 'Opened live storefront theme customizer.')}
                          className="text-xs font-semibold text-[#0099FF] hover:underline"
                        >
                          Website theme →
                        </button>
                      </div>

                      <div className="mt-3.5 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2">
                            <span className="text-amber-400">⚡</span>
                            <span>
                              Festival theme <strong>{activeTheme}</strong> is live
                            </span>
                          </span>
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                            LIVE
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 text-slate-400">
                            <Snowflake className="h-3.5 w-3.5 text-sky-400" />
                            <span>
                              {activeTheme} effects are {christmasEffectsOn ? 'on' : 'off'}
                            </span>
                          </span>
                          <button
                            onClick={() => {
                              setChristmasEffectsOn((v) => !v);
                              addToast(
                                `${activeTheme} Effects ${!christmasEffectsOn ? 'Enabled' : 'Paused'}`,
                                'Updated live storefront animation layer.'
                              );
                            }}
                            className={`relative h-5 w-9 rounded-full transition-colors ${
                              christmasEffectsOn ? 'bg-[#0099FF]' : 'bg-slate-600'
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                                christmasEffectsOn ? 'left-[18px]' : 'left-0.5'
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Quick Theme Switcher Pills */}
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {FESTIVAL_THEMES.map((t) => (
                          <button
                            key={t.id}
                            onClick={() => {
                              setActiveTheme(t.id);
                              addToast(`Theme Switched to ${t.label}`, `Storefront festival look updated to ${t.label}.`);
                            }}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                              activeTheme === t.id
                                ? 'border-[#0099FF] bg-[#0099FF]/15 text-[#0099FF]'
                                : isDark
                                ? 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            }`}
                          >
                            {t.emoji} {t.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </SpotlightCard>

                {/* Today's Visits Card */}
                <SpotlightCard isDark={isDark} className="flex-1">
                  <div className="flex h-full flex-col justify-between p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-bold">
                        <Calendar className="h-4 w-4 text-[#0099FF]" />
                        <span>Today&apos;s visits</span>
                      </div>
                      <button
                        onClick={() => setActiveNav('appointments')}
                        className="text-xs font-semibold text-[#0099FF] hover:underline"
                      >
                        All appointments →
                      </button>
                    </div>

                    {todayVisits.length === 0 ? (
                      <div className="my-5 flex flex-col items-center justify-center text-center">
                        <div
                          className={`mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl border ${
                            isDark
                              ? 'border-white/10 bg-white/[0.04] text-slate-400'
                              : 'border-slate-200 bg-slate-100 text-slate-500'
                          }`}
                        >
                          <Calendar className="h-5 w-5" />
                        </div>
                        <p className="text-xs font-medium text-slate-400">
                          No app bookings for today.
                        </p>
                      </div>
                    ) : (
                      <div className="my-3 space-y-2">
                        {todayVisits.map((v) => (
                          <div
                            key={v.id}
                            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                              isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-slate-50'
                            }`}
                          >
                            <div>
                              <div className="font-semibold">{v.name}</div>
                              <div className="text-[11px] text-slate-400">{v.service}</div>
                            </div>
                            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                              {v.time}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <button
                      onClick={() => setIsVisitModalOpen(true)}
                      className={`w-full rounded-xl border py-2 text-xs font-semibold transition-colors ${
                        isDark
                          ? 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-[#0099FF]/50 hover:text-[#0099FF]'
                          : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-sky-50 hover:text-sky-600'
                      }`}
                    >
                      + Book Walk-in Slot
                    </button>
                  </div>
                </SpotlightCard>
              </div>
            </section>

            {/* ==============================================================
                4. "RECENT ORDERS" — HIGH-CRAFT INTERACTIVE DATA TABLE
               ============================================================== */}
            <section>
              <SpotlightCard isDark={isDark}>
                <div className="p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0099FF]/15 text-[#0099FF]">
                        <ShoppingBag className="h-4 w-4" />
                      </div>
                      <h2 className="text-base font-bold">Recent orders</h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Search input */}
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={orderSearch}
                          onChange={(e) => setOrderSearch(e.target.value)}
                          placeholder="Search customer or #ID..."
                          className={`w-48 rounded-xl border py-2 pl-8 pr-3 text-xs focus:border-[#0099FF] focus:outline-none sm:w-56 ${
                            isDark
                              ? 'border-white/10 bg-white/[0.04] text-white placeholder-slate-500'
                              : 'border-slate-200 bg-slate-50 text-slate-900 placeholder-slate-400'
                          }`}
                        />
                      </div>

                      {/* Status Filter Pills */}
                      <div
                        className={`inline-flex rounded-xl border p-0.5 ${
                          isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-slate-100'
                        }`}
                      >
                        {['All', 'Processing', 'Delivered'].map((st) => (
                          <button
                            key={st}
                            onClick={() => setOrderStatusFilter(st)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                              orderStatusFilter === st
                                ? 'bg-[#0099FF] text-white'
                                : isDark
                                ? 'text-slate-400 hover:text-white'
                                : 'text-slate-600'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>

                      <button
                        onClick={() => setActiveNav('all-orders')}
                        className="text-xs font-semibold text-[#0099FF] hover:underline"
                      >
                        All orders →
                      </button>
                    </div>
                  </div>

                  {/* Responsive Table */}
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                      <thead>
                        <tr
                          className={`border-b text-[11px] font-semibold uppercase tracking-wider text-slate-400 ${
                            isDark ? 'border-white/10' : 'border-slate-200'
                          }`}
                        >
                          <th className="pb-3 pl-2">Order ID</th>
                          <th className="pb-3">Customer</th>
                          <th className="pb-3">Status</th>
                          <th className="pb-3 text-right">Amount</th>
                          <th className="pb-3 text-right">Date</th>
                          <th className="pb-3 pr-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {filteredOrders.map((ord) => {
                          const initials = ord.customer
                            .split(' ')
                            .map((w) => w[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase();
                          const isProcessing = ord.status === 'Processing';

                          return (
                            <tr
                              key={ord.id}
                              onClick={() => setSelectedOrder(ord)}
                              className={`group cursor-pointer transition-colors ${
                                isDark ? 'hover:bg-white/[0.04]' : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-3.5 pl-2 font-mono text-xs font-bold text-[#0099FF]">
                                {ord.id}
                              </td>
                              <td className="py-3.5">
                                <div className="flex items-center gap-2.5">
                                  <div
                                    className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold ${
                                      isDark
                                        ? 'bg-white/10 text-slate-200'
                                        : 'bg-slate-200 text-slate-700'
                                    }`}
                                  >
                                    {initials}
                                  </div>
                                  <div>
                                    <div className="text-xs font-semibold">{ord.customer}</div>
                                    <div className="text-[11px] text-slate-400">{ord.city}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                    isProcessing
                                      ? 'bg-[#0099FF]/15 text-[#0099FF]'
                                      : 'bg-emerald-500/15 text-emerald-400'
                                  }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      isProcessing
                                        ? 'animate-pulse bg-[#0099FF]'
                                        : 'bg-emerald-400'
                                    }`}
                                  />
                                  {ord.status}
                                </span>
                              </td>
                              <td className="py-3.5 text-right font-mono text-xs font-bold tabular-nums">
                                ₹{ord.amount.toLocaleString('en-IN')}
                              </td>
                              <td className="py-3.5 text-right text-xs text-slate-400">
                                {ord.date}
                              </td>
                              <td className="py-3.5 pr-2 text-right">
                                <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[11px] font-medium text-slate-400 transition-colors group-hover:border-[#0099FF]/40 group-hover:text-[#0099FF]">
                                  Inspect
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </SpotlightCard>
            </section>

            {/* ==============================================================
                5. "YOUR SECTIONS" — INTERACTIVE MODULE DOCK (4 + 3 BENTO)
               ============================================================== */}
            <section className="pb-6">
              <div className="mb-3.5 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                YOUR SECTIONS
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {SIDEBAR_GROUPS.map((group) => {
                  const Icon = group.icon;
                  return (
                    <SpotlightCard key={group.id} isDark={isDark}>
                      <div className="p-4">
                        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                          <Icon className="h-3.5 w-3.5 text-[#0099FF]" />
                          <span>{group.label}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {group.items.map((item) => (
                            <button
                              key={item.id}
                              onClick={() => {
                                setActiveNav(item.id);
                                addToast(
                                  `Navigated to ${item.label}`,
                                  `Opened ${group.label} → ${item.label}`
                                );
                              }}
                              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all ${
                                isDark
                                  ? 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-[#0099FF]/50 hover:bg-[#0099FF]/15 hover:text-white'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </SpotlightCard>
                  );
                })}
              </div>
            </section>
          </main>
        </div>
      </div>

      {/* ====================================================================
          MODAL: SHADCN / CMDK COMMAND PALETTE (Cmd+K)
         ==================================================================== */}
      {isCmdOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-4 pt-20 backdrop-blur-sm">
          <div
            className={`w-full max-w-xl overflow-hidden rounded-2xl border shadow-2xl ${
              isDark ? 'border-white/15 bg-[#0c1018]' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center border-b border-white/10 px-4 py-3">
              <Search className="mr-3 h-4 w-4 text-[#0099FF]" />
              <input
                autoFocus
                type="text"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Type a command, order #1134, or section..."
                className="w-full bg-transparent text-sm focus:outline-none"
              />
              <button
                onClick={() => setIsCmdOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              <div className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Quick Orders
              </div>
              {orders
                .filter(
                  (o) =>
                    !cmdQuery ||
                    o.customer.toLowerCase().includes(cmdQuery.toLowerCase()) ||
                    o.id.includes(cmdQuery)
                )
                .slice(0, 4)
                .map((ord) => (
                  <button
                    key={ord.id}
                    onClick={() => {
                      setIsCmdOpen(false);
                      setSelectedOrder(ord);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs ${
                      isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-slate-100'
                    }`}
                  >
                    <span>
                      <strong className="text-[#0099FF]">{ord.id}</strong> · {ord.customer}
                    </span>
                    <span className="font-mono font-semibold">
                      ₹{ord.amount.toLocaleString('en-IN')}
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SLIDE-OVER SHEET: ORDER INSPECTOR DRAWER
         ==================================================================== */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
          <div
            className={`flex h-full w-full max-w-md flex-col border-l p-6 shadow-2xl ${
              isDark ? 'border-white/10 bg-[#0b0f17]' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <div className="font-mono text-xs font-bold text-[#0099FF]">
                  ORDER {selectedOrder.id}
                </div>
                <h3 className="text-lg font-bold">{selectedOrder.customer}</h3>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="rounded-xl border border-white/10 p-2 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex-1 space-y-4 text-xs">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="text-slate-400">Item</div>
                <div className="mt-1 text-sm font-semibold">{selectedOrder.product}</div>
                <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
                  <span className="text-slate-400">{selectedOrder.payment}</span>
                  <span className="font-mono text-base font-bold text-[#0099FF]">
                    ₹{selectedOrder.amount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Current Status</span>
                  <span className="font-bold text-emerald-400">{selectedOrder.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Order Date</span>
                  <span>{selectedOrder.date}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Destination</span>
                  <span>{selectedOrder.city}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 border-t border-white/10 pt-4">
              <button
                onClick={() => handleUpdateOrderStatus(selectedOrder.id, 'Processing')}
                className="rounded-xl border border-white/15 py-2.5 text-xs font-semibold hover:bg-white/5"
              >
                Mark Processing
              </button>
              <button
                onClick={() => handleUpdateOrderStatus(selectedOrder.id, 'Delivered')}
                className="rounded-xl bg-[#0099FF] py-2.5 text-xs font-bold text-white shadow-[0_0_20px_rgba(0,153,255,0.35)] hover:bg-sky-500"
              >
                Mark Delivered
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL: ATTENTION ITEM QUICK INSPECTOR
         ==================================================================== */}
      {selectedAttention && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
              isDark ? 'border-white/15 bg-[#0c1018]' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0099FF]">
                  {selectedAttention.category} · Needs Attention
                </span>
                <h3 className="mt-1 text-xl font-bold">
                  {selectedAttention.count} {selectedAttention.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedAttention(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm text-slate-400">{selectedAttention.detail}</p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setSelectedAttention(null)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold"
              >
                Close
              </button>
              <button
                onClick={() => {
                  const title = selectedAttention.title;
                  const act = selectedAttention.actionLabel;
                  setSelectedAttention(null);
                  addToast(`${act} Triggered`, `Action queued for ${title}.`, 'emerald');
                }}
                className="rounded-xl bg-[#0099FF] px-4 py-2 text-xs font-bold text-white"
              >
                {selectedAttention.actionLabel} Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL: BOOK WALK-IN SLOT (Adds to Today's Visits)
         ==================================================================== */}
      {isVisitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
              isDark ? 'border-white/15 bg-[#0c1018]' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold">Book Walk-in Clinic Slot</h3>
              <button
                onClick={() => setIsVisitModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddVisit} className="space-y-3.5 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-400">Client Name</label>
                <input
                  type="text"
                  required
                  value={visitName}
                  onChange={(e) => setVisitName(e.target.value)}
                  placeholder="e.g. Rahul Verma"
                  className={`w-full rounded-xl border px-3.5 py-2.5 focus:border-[#0099FF] focus:outline-none ${
                    isDark ? 'border-white/15 bg-white/[0.04]' : 'border-slate-200 bg-slate-50'
                  }`}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-400">Service</label>
                  <select
                    value={visitService}
                    onChange={(e) => setVisitService(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2.5 focus:border-[#0099FF] focus:outline-none ${
                      isDark ? 'border-white/15 bg-[#121824]' : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <option>Hair Patch Trial</option>
                    <option>Swiss Lace Fitting</option>
                    <option>Service & Refix</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-400">Time Slot</label>
                  <select
                    value={visitTime}
                    onChange={(e) => setVisitTime(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2.5 focus:border-[#0099FF] focus:outline-none ${
                      isDark ? 'border-white/15 bg-[#121824]' : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <option>6:30 PM</option>
                    <option>7:15 PM</option>
                    <option>8:00 PM</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="mt-2 w-full rounded-xl bg-[#0099FF] py-2.5 font-bold text-white shadow-[0_0_20px_rgba(0,153,255,0.35)] hover:bg-sky-500"
              >
                Confirm Walk-in Visit
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================================
          SONNER-STYLE STACKED TOAST NOTIFICATIONS
         ==================================================================== */}
      <div className="fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 rounded-2xl border p-3.5 shadow-2xl backdrop-blur-xl ${
              isDark
                ? 'border-white/15 bg-[#0c1018]/95 text-white'
                : 'border-slate-200 bg-white/95 text-slate-900'
            }`}
          >
            <CheckCircle2
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                t.tone === 'emerald'
                  ? 'text-emerald-400'
                  : t.tone === 'amber'
                  ? 'text-amber-400'
                  : 'text-[#0099FF]'
              }`}
            />
            <div className="flex-1 text-xs">
              <div className="font-bold">{t.title}</div>
              {t.description && <div className="mt-0.5 text-slate-400">{t.description}</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}