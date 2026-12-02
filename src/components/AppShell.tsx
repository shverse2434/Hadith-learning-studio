import React, { useMemo, useState } from 'react';
import { ASSETS } from '../data/demoData';
import { useAuth } from '../contexts/AuthContext';
import {
  AppNotification,
  BackendCapabilities,
  Document,
  LearningPack,
  MasterHadith,
  NavRoute,
  Tenant,
  User,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface NavItem {
  id: NavRoute;
  label: string;
  icon: string;
  adminOnly?: boolean;
}

export const SIDEBAR_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'learning-paths', label: 'Learning Paths', icon: 'route' },
  { id: 'assessments', label: 'Assessments & Exams', icon: 'quiz' },
  { id: 'teacher-workspace', label: 'Classes & Teaching', icon: 'school' },
  { id: 'hadith-library', label: 'Central Hadith Library', icon: 'account_balance' },
  { id: 'master-hadith', label: 'Master Hadith', icon: 'library_books' },
  { id: 'advanced-search', label: 'Arabic + Bangla Search', icon: 'manage_search' },
  { id: 'manual-entry', label: 'Manual Hadith Entry', icon: 'edit_note' },
  { id: 'source-management', label: 'Source & Editions', icon: 'fact_check' },
  { id: 'my-pdf-library', label: 'My PDF Library', icon: 'menu_book' },
  { id: 'reading-workspace', label: 'Reading Workspace', icon: 'picture_as_pdf' },
  { id: 'generate-resources', label: 'Generate Resources', icon: 'auto_awesome' },
  { id: 'my-learning-packs', label: 'My Learning Packs', icon: 'inventory_2' },
  { id: 'revision-workspace', label: 'Revision Workspace', icon: 'style' },
  { id: 'review-queue', label: 'Review Queue', icon: 'verified_user' },
  { id: 'institution-workspace', label: 'Institution Workspace', icon: 'groups' },
  { id: 'import-admin', label: 'Collection Import Admin', icon: 'cloud_upload', adminOnly: true },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

export const ROUTE_TITLES: Record<NavRoute, string> = {
  dashboard: 'Dashboard',
  'learning-paths': 'Learning Paths & Curriculum',
  assessments: 'Assessment & Examination Engine',
  'teacher-workspace': 'Classes, Study Circles & Teaching',
  'my-pdf-library': 'My PDF Library',
  'hadith-library': 'Central Hadith Library',
  'master-hadith': 'Master Hadith Workspace',
  'advanced-search': 'Advanced Arabic + Bangla Search',
  'manual-entry': 'Manual Hadith Entry',
  'source-management': 'Source & Edition Management',
  'import-admin': 'Seven-Collection Import Admin',
  'generate-resources': 'Selective Resource Generation',
  'my-learning-packs': 'My Learning Packs',
  'reading-workspace': 'PDF Reading Workspace',
  'revision-workspace': 'Revision Workspace',
  'review-queue': 'Scholarly Review Queue',
  'institution-workspace': 'Institution Workspace',
  settings: 'Studio Settings',
};

interface AppShellProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  user: User;
  tenants?: Tenant[];
  activeTenantId?: string;
  onChangeTenant?: (tenantId: string) => void;
  awaitingReviewCount: number;
  notifications?: AppNotification[];
  onMarkNotificationRead?: (id: string) => void;
  capabilities: BackendCapabilities;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  hadiths: MasterHadith[];
  documents: Document[];
  packs: LearningPack[];
  onSelectHadith: (id: string) => void;
  onSelectDocument: (id: string) => void;
  onSelectPack: (masterHadithId: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onOpenMobileSearch: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeRoute,
  onNavigate,
  user,
  tenants = [],
  activeTenantId,
  onChangeTenant,
  awaitingReviewCount,
  notifications = [],
  onMarkNotificationRead,
  capabilities,
  searchQuery,
  onSearchChange,
  hadiths,
  documents,
  packs,
  onSelectHadith,
  onSelectDocument,
  onSelectPack,
  searchInputRef,
  onOpenMobileSearch,
  children,
}) => {
  const { isSignedIn, isAdmin, isReviewer, signInWithGoogle, signOut, firebaseUser } =
    useAuth();
  const canViewImportAdmin = isAdmin || isReviewer;
  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const totalBellCount = awaitingReviewCount + unreadNotifCount;
  const visibleSidebarItems = SIDEBAR_ITEMS.filter(
    (item) => !item.adminOnly || canViewImportAdmin
  );

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { hadiths: [], documents: [], packs: [] };
    return {
      hadiths: hadiths
        .filter(
          (h) =>
            h.title.toLowerCase().includes(q) ||
            h.banglaTitle.toLowerCase().includes(q) ||
            h.code.toLowerCase().includes(q) ||
            h.arabicMatn.includes(searchQuery.trim()) ||
            h.banglaTranslation.toLowerCase().includes(q) ||
            h.book.toLowerCase().includes(q)
        )
        .slice(0, 4),
      documents: documents
        .filter(
          (d) =>
            d.title.toLowerCase().includes(q) ||
            d.subtitle.toLowerCase().includes(q) ||
            d.category.toLowerCase().includes(q)
        )
        .slice(0, 3),
      packs: packs
        .filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.banglaTitle.toLowerCase().includes(q)
        )
        .slice(0, 3),
    };
  }, [searchQuery, hadiths, documents, packs]);

  const hasResults =
    searchResults.hadiths.length > 0 ||
    searchResults.documents.length > 0 ||
    searchResults.packs.length > 0;

  const renderSidebarNav = (onAfterSelect?: () => void) => (
    <div className="flex flex-col h-full bg-[#EAF0E9]/92 backdrop-blur-md border-e border-outline-variant/35">
      <div className="px-5 pt-5 pb-4 border-b border-outline-variant/25">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            onAfterSelect?.();
          }}
          className="flex items-center gap-3 text-start cursor-pointer"
        >
          <ResilientImage
            src={ASSETS.logo}
            alt="Hadith Learning Studio"
            className="w-10 h-10 rounded-xl object-cover shadow-xs shrink-0"
            fallbackIcon="mosque"
          />
          <div>
            <p className="font-serif text-[16px] font-bold text-primary leading-tight">
              Hadith Studio
            </p>
            <p className="text-[11px] font-medium text-on-surface-variant">
              Arabic + Bangla Platform
            </p>
          </div>
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5" aria-label="Primary">
        {visibleSidebarItems.map((item) => {
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onAfterSelect?.();
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[13px] transition-all cursor-pointer ${
                active
                  ? 'bg-card-white text-primary font-bold shadow-[0_6px_16px_-4px_rgba(20,92,69,0.14)] border border-primary/15'
                  : 'text-on-surface-variant font-medium hover:bg-card-white/60 hover:text-on-surface'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`material-symbols-outlined text-[18px] shrink-0 ${
                    active ? 'text-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </div>
              {item.id === 'review-queue' && awaitingReviewCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-tertiary-fixed text-on-tertiary-fixed text-[10px] font-bold tabular-nums">
                  {awaitingReviewCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3.5 border-t border-outline-variant/25 space-y-2.5">
        {tenants.length > 0 && onChangeTenant && (
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1">
              Workspace Tenant
            </label>
            <select
              value={activeTenantId}
              onChange={(e) => onChangeTenant(e.target.value)}
              className="w-full rounded-xl bg-card-white/90 border border-outline-variant/35 px-2.5 py-1.5 text-[11px] font-semibold text-ink-dark"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="bg-card-white/85 rounded-xl p-2.5 border border-outline-variant/30 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-on-surface truncate">
                {firebaseUser?.displayName || user.name}
              </p>
              <p className="text-[10px] text-on-surface-variant truncate">
                {isSignedIn
                  ? isAdmin
                    ? 'Platform Admin'
                    : user.saasRole
                  : 'Local / Demo Mode'}
              </p>
            </div>
            {isSignedIn ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="px-2 py-1 rounded-lg bg-surface-container-low text-[10px] font-bold text-ink-dark hover:bg-surface-container shrink-0"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-2 py-1 rounded-lg bg-primary text-on-primary text-[10px] font-bold shrink-0"
              >
                Google Sign-In
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas-main text-ink-dark flex flex-col">
      {/* Fixed Desktop Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 start-0 w-64 z-40">
        {renderSidebarNav()}
      </aside>

      {/* Collapsible Tablet/Mobile Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-[70] flex">
          <div
            className="fixed inset-0 bg-ink-dark/40 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-4 end-3 z-20 w-8 h-8 rounded-lg bg-card-white text-on-surface flex items-center justify-center shadow-xs"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
            {renderSidebarNav(() => setMobileNavOpen(false))}
          </aside>
        </div>
      )}

      {/* Top Toolbar (Responsive Desktop + Compact Mobile <=56px) */}
      <header className="fixed top-0 inset-x-0 lg:ps-64 z-30 glass-surface border-b border-outline-variant/30">
        <div className="h-14 lg:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          {/* Left: Hamburger + Breadcrumb */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation sidebar"
              className="lg:hidden w-9 h-9 rounded-xl bg-card-white border border-outline-variant/35 flex items-center justify-center text-on-surface"
            >
              <span className="material-symbols-outlined text-[20px]">menu</span>
            </button>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-on-surface-variant">
                <span>Hadith Studio</span>
                <span aria-hidden="true">/</span>
                <span className="font-semibold text-primary">
                  {ROUTE_TITLES[activeRoute]}
                </span>
              </div>
              <p className="sm:hidden font-serif text-base font-bold text-primary truncate">
                {ROUTE_TITLES[activeRoute]}
              </p>
            </div>
          </div>

          {/* Center: Global Search (Desktop & Tablet) */}
          <div className="hidden md:block relative flex-1 max-w-md mx-4">
            <div className="flex items-center gap-2 bg-card-white/90 border border-outline-variant/40 rounded-xl px-3.5 py-2 focus-within:ring-2 focus-within:ring-primary/30">
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                search
              </span>
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Search Arabic, Bangla, Hadith code, or PDF..."
                className="w-full bg-transparent text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="text-on-surface-variant hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              )}
            </div>

            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute top-full mt-2 inset-x-0 bg-card-white rounded-xl shadow-xl border border-outline-variant/40 p-3 z-50 max-h-96 overflow-y-auto space-y-3">
                {!hasResults ? (
                  <p className="text-xs text-on-surface-variant py-3 text-center">
                    No matching Hadith, PDF, or Learning Pack found.
                  </p>
                ) : (
                  <>
                    {searchResults.hadiths.length > 0 && (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-primary px-2 mb-1">
                          Master Hadiths
                        </p>
                        {searchResults.hadiths.map((h) => (
                          <button
                            key={h.id}
                            type="button"
                            onMouseDown={() => {
                              onSelectHadith(h.id);
                              onSearchChange('');
                            }}
                            className="w-full text-start px-2.5 py-2 rounded-lg hover:bg-surface-container-low flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-on-surface truncate">
                                {h.title} · {h.banglaTitle}
                              </p>
                              <p className="text-[11px] text-on-surface-variant truncate">
                                {h.book} #{h.hadithNumber}
                              </p>
                            </div>
                            <span className="text-[10px] font-mono font-bold text-primary shrink-0">
                              {h.code}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.documents.length > 0 && (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-secondary px-2 mb-1">
                          PDF Library
                        </p>
                        {searchResults.documents.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onMouseDown={() => {
                              onSelectDocument(d.id);
                              onSearchChange('');
                            }}
                            className="w-full text-start px-2.5 py-2 rounded-lg hover:bg-surface-container-low"
                          >
                            <p className="text-xs font-semibold text-on-surface truncate">
                              {d.title}
                            </p>
                            <p className="text-[11px] text-on-surface-variant truncate">
                              Page {d.currentPage} of {d.totalPages}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.packs.length > 0 && (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-tertiary px-2 mb-1">
                          Learning Packs
                        </p>
                        {searchResults.packs.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onMouseDown={() => {
                              onSelectPack(p.masterHadithId);
                              onSearchChange('');
                            }}
                            className="w-full text-start px-2.5 py-2 rounded-lg hover:bg-surface-container-low"
                          >
                            <p className="text-xs font-semibold text-on-surface truncate">
                              {p.title} ({p.generatedCount}/{p.totalCount})
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right: Mobile Search Trigger + Notifications + User Profile */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenMobileSearch}
              aria-label="Search library"
              className="md:hidden w-9 h-9 rounded-xl bg-card-white border border-outline-variant/35 flex items-center justify-center text-on-surface"
            >
              <span className="material-symbols-outlined text-[19px]">search</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((v) => !v)}
                aria-label="Notifications"
                className="relative w-9 h-9 rounded-xl bg-card-white border border-outline-variant/35 flex items-center justify-center text-on-surface hover:border-primary/40"
              >
                <span className="material-symbols-outlined text-[19px]">notifications</span>
                {totalBellCount > 0 && (
                  <span className="absolute -top-1 -end-1 min-w-[16px] h-4 px-1 rounded-full bg-primary text-on-primary text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {totalBellCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute end-0 top-full mt-2 w-80 bg-card-white rounded-xl shadow-xl border border-outline-variant/40 p-3 z-50 space-y-2 max-h-96 overflow-y-auto">
                  <div className="flex items-center justify-between pb-2 border-b border-outline-variant/25">
                    <span className="text-xs font-bold text-on-surface">
                      Notifications &amp; Queue
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotificationsOpen(false);
                        onNavigate('review-queue');
                      }}
                      className="text-[11px] font-semibold text-primary hover:underline"
                    >
                      Review Queue ({awaitingReviewCount})
                    </button>
                  </div>

                  {notifications.length > 0 ? (
                    <div className="space-y-1.5">
                      {notifications.slice(0, 6).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.read) onMarkNotificationRead?.(n.id);
                            setNotificationsOpen(false);
                            if (n.targetRoute) onNavigate(n.targetRoute);
                          }}
                          className={`w-full text-start p-2 rounded-lg text-xs transition-colors ${
                            n.read
                              ? 'bg-surface-container-low/50 text-on-surface-variant'
                              : 'bg-primary-fixed/35 text-ink-dark font-semibold'
                          }`}
                        >
                          <p className="truncate">{n.title}</p>
                          <p className="text-[11px] opacity-85 truncate">{n.message}</p>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      {awaitingReviewCount} item{awaitingReviewCount === 1 ? '' : 's'} currently
                      awaiting scholarly review or verification.
                    </p>
                  )}

                  {!capabilities.aiConfigured && (
                    <p className="text-[11px] text-on-tertiary-fixed bg-tertiary-fixed/60 rounded-lg p-2">
                      AI &amp; OCR endpoints require server GEMINI_API_KEY configuration.
                    </p>
                  )}
                </div>
              )}
            </div>

            {isSignedIn ? (
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="hidden sm:flex items-center gap-2 ps-1.5 pe-2.5 py-1 rounded-xl bg-card-white border border-outline-variant/35 hover:border-primary/40 transition-colors"
              >
                <ResilientImage
                  src={firebaseUser?.photoURL || user.avatarUrl}
                  alt={firebaseUser?.displayName || user.name}
                  className="w-7 h-7 rounded-lg object-cover"
                  fallbackIcon="person"
                />
                <div className="text-start">
                  <p className="text-xs font-bold text-on-surface leading-none">
                    {firebaseUser?.displayName || user.name}
                  </p>
                  <p className="text-[10px] text-on-surface-variant mt-0.5 leading-none">
                    {isAdmin ? 'Admin · ' : ''}
                    {user.hijriDateLabel}
                  </p>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-on-primary text-xs font-semibold shadow-xs"
              >
                <span className="material-symbols-outlined text-[16px]">login</span>
                <span className="hidden sm:inline">Google Sign-In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <div className="lg:ps-64 flex-1 flex flex-col">
        <main className="relative pt-14 lg:pt-16 pb-20 lg:pb-10 w-full px-4 sm:px-6 lg:px-8 flex-1">
          {children}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation Bar (56px) */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 pb-safe glass-surface border-t border-outline-variant/35 grid grid-cols-5"
      >
        {(
          [
            { id: 'dashboard', label: 'Home', icon: 'home' },
            { id: 'hadith-library', label: 'Library', icon: 'account_balance' },
            { id: 'advanced-search', label: 'Search', icon: 'manage_search' },
            { id: 'master-hadith', label: 'Master', icon: 'library_books' },
            { id: 'generate-resources', label: 'Resources', icon: 'auto_awesome' },
          ] as const
        ).map((tab) => {
          const active = activeRoute === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                active ? 'text-primary' : 'text-on-surface-variant'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
