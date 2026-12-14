import { useState } from "react";
import { LogOut, Menu, Moon, Sun, UserCheck, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import type { AuthTabMode, ViewMode } from "../types";

interface NavbarProps {
  currentView: ViewMode;
  onNavigate: (view: ViewMode, sectionId?: string) => void;
  onOpenAuth: (tab: AuthTabMode) => void;
}

export function Navbar({ currentView, onNavigate, onOpenAuth }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { userProfile, authReady, authActionLoading, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const handleLinkClick = (view: ViewMode, sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigate(view, sectionId);
  };

  const handleAuthClick = (tab: AuthTabMode) => {
    setMobileMenuOpen(false);
    onOpenAuth(tab);
  };

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    onNavigate("landing");
  };

  const roleLabel = userProfile?.role === "recruiter" ? "Recruiter" : "Student";
  const dashboardView: ViewMode | null = userProfile
    ? userProfile.role === "recruiter"
      ? "recruiter"
      : "student"
    : null;

  return (
    <header className="sticky top-0 z-40 border-b border-[#1E293B] bg-[#0F172A] text-[#FFFFFF] transition-colors duration-200 dark:border-[#334155]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleLinkClick("landing")}
          className="font-display text-lg font-bold tracking-tight text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:text-[#22D3EE] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#22D3EE]"
        >
          TalentMatch <span className="text-[#22D3EE]">AI</span>
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#CBD5E1]"
        >
          <button
            type="button"
            onClick={() => handleLinkClick("landing")}
            className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:text-[#FFFFFF] hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#22D3EE] ${
              currentView === "landing" ? "font-semibold text-[#FFFFFF]" : ""
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick("landing", "how-it-works")}
            className="whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:text-[#FFFFFF] hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#22D3EE]"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick("landing", "features")}
            className="whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:text-[#FFFFFF] hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#22D3EE]"
          >
            Features
          </button>
          {dashboardView && (
            <button
              type="button"
              onClick={() => handleLinkClick(dashboardView)}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:text-[#FFFFFF] hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#22D3EE] ${
                currentView === dashboardView
                  ? "font-semibold text-[#22D3EE]"
                  : "text-[#A78BFA]"
              }`}
            >
              {roleLabel} Dashboard
            </button>
          )}
        </nav>

        {/* Zone 3: Top-Right Theme Toggle + Auth Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-pressed={isDark}
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#334155] bg-[#1E293B] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 hover:border-[#22D3EE] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
          >
            {isDark ? (
              <>
                <Sun className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
                <span>Dark</span>
              </>
            )}
          </button>

          {/* Desktop Auth Controls */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            {!authReady ? (
              <span className="text-xs font-medium text-[#CBD5E1]">
                Checking session...
              </span>
            ) : userProfile ? (
              <div className="flex items-center gap-2.5">
                <div
                  className="flex items-center gap-2 border-r border-[#334155] pr-2.5"
                  title={userProfile.email}
                >
                  {userProfile.photoURL ? (
                    <img
                      src={userProfile.photoURL}
                      alt={userProfile.displayName}
                      referrerPolicy="no-referrer"
                      className="h-8 w-8 rounded-full border border-[#334155] object-cover"
                    />
                  ) : (
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#7C3AED] text-xs font-bold text-[#FFFFFF]">
                      {userProfile.displayName.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="text-left leading-tight">
                    <p className="max-w-[110px] lg:max-w-[140px] truncate text-xs font-semibold text-[#FFFFFF]">
                      {userProfile.displayName}
                    </p>
                    <p className="text-[11px] font-medium text-[#22D3EE]">
                      {roleLabel} Account
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={authActionLoading}
                  onClick={handleLogout}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#334155] bg-[#1E293B] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 hover:border-[#A78BFA] active:scale-[0.98] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
                >
                  <LogOut className="h-3.5 w-3.5 text-[#CBD5E1]" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAuthClick("login")}
                  className="min-h-[38px] rounded-lg border border-[#334155] bg-transparent px-3.5 py-1.5 text-sm font-medium text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 hover:border-[#22D3EE] hover:text-[#22D3EE] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => handleAuthClick("signup")}
                  className="min-h-[38px] rounded-lg bg-[#7C3AED] px-4 py-1.5 text-sm font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 hover:bg-[#6D28D9] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
                >
                  Sign Up
                </button>
              </div>
            )}
          </div>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#334155] text-[#FFFFFF] hover:border-[#22D3EE] md:hidden cursor-pointer transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-[#22D3EE]"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="animate-page-enter border-t border-[#1E293B] bg-[#0F172A] px-4 py-4 md:hidden dark:border-[#334155]">
          <div className="flex flex-col gap-1">
            {userProfile && (
              <div className="mb-2 flex items-center gap-3 rounded-lg border border-[#334155] bg-[#1E293B] px-3 py-2.5">
                <UserCheck className="h-4 w-4 shrink-0 text-[#22D3EE]" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#FFFFFF]">
                    {userProfile.displayName}
                  </p>
                  <p className="truncate text-xs text-[#CBD5E1]">
                    {userProfile.email} · {roleLabel}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleLinkClick("landing")}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-[#FFFFFF] hover:bg-[#1E293B] cursor-pointer transition-colors duration-200"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleLinkClick("landing", "how-it-works")}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-[#CBD5E1] hover:bg-[#1E293B] hover:text-[#FFFFFF] cursor-pointer transition-colors duration-200"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => handleLinkClick("landing", "features")}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-[#CBD5E1] hover:bg-[#1E293B] hover:text-[#FFFFFF] cursor-pointer transition-colors duration-200"
            >
              Features
            </button>

            {dashboardView && (
              <button
                type="button"
                onClick={() => handleLinkClick(dashboardView)}
                className={`flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium hover:bg-[#1E293B] cursor-pointer transition-colors duration-200 ${
                  currentView === dashboardView ? "text-[#22D3EE]" : "text-[#A78BFA]"
                }`}
              >
                {roleLabel} Dashboard
              </button>
            )}

            <div className="mt-2 border-t border-[#1E293B] pt-3 dark:border-[#334155]">
              {userProfile ? (
                <button
                  type="button"
                  disabled={authActionLoading}
                  onClick={handleLogout}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#334155] bg-[#1E293B] px-4 text-sm font-semibold text-[#FFFFFF] cursor-pointer transition-colors duration-200 hover:border-[#A78BFA] disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4 text-[#CBD5E1]" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleAuthClick("login")}
                    className="flex min-h-[44px] items-center justify-center rounded-lg border border-[#334155] bg-[#1E293B] px-4 text-sm font-semibold text-[#FFFFFF] cursor-pointer transition-colors duration-200 hover:border-[#22D3EE]"
                  >
                    Log In
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAuthClick("signup")}
                    className="flex min-h-[44px] items-center justify-center rounded-lg bg-[#7C3AED] px-4 text-sm font-semibold text-[#FFFFFF] cursor-pointer transition-colors duration-200 hover:bg-[#6D28D9]"
                  >
                    Sign Up
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
