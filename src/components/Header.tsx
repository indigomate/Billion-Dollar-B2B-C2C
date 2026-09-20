import { useEffect, useState } from "react";
import { navigate } from "../App";
import { destinationAfterAuth, postAuthPath, type PostAuthDestination } from "../lib/auth-flow";
import { useAuth } from "../hooks/useAuth";
import { HidiLogo } from "./ui/HidiLogo";
import { StaggeredMenu } from "./ui/StaggeredMenu";

type NavItem = {
  id: string;
  label: string;
  href: string;
};

const NAV_LINKS: NavItem[] = [
  { id: "jobs", label: "Jobs", href: "/jobs" },
  { id: "blueprints", label: "Blueprints", href: "/blueprints" },
  { id: "guides", label: "Guides", href: "/guides" },
  { id: "blog", label: "Blog", href: "/blog" },
  { id: "lawyers", label: "For Lawyers", href: "/for-lawyers" },
];

const SOCIAL_ITEMS = [
  { label: "Twitter", link: "https://twitter.com" },
  { label: "LinkedIn", link: "https://linkedin.com" },
];

function dashboardLabelFor(dest: PostAuthDestination | null): string {
  if (!dest) return "Log in";
  switch (dest.to) {
    case "/confirm-email":
      return "Confirm email";
    case "/dashboard":
      return "Dashboard";
    case "/onboarding":
      return "Finish setup";
    default: {
      const _never: never = dest;
      return _never;
    }
  }
}

function goTo(href: string) {
  if (href.startsWith("#")) {
    if (window.location.pathname === "/" || window.location.pathname === "") {
      document.querySelector(href)?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    navigate(`/${href}`);
    return;
  }
  navigate(href);
}

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const { user, profile, signOut } = useAuth();

  const dest = user ? destinationAfterAuth(user, profile) : null;
  const dashboardLink = dest ? postAuthPath(dest) : "/login";
  const dashboardLabel = dashboardLabelFor(dest);

  const menuItems = [
    ...NAV_LINKS.map((item) => ({ label: item.label, link: item.href })),
    ...(user
      ? [
          { label: dashboardLabel, link: dashboardLink },
          { label: "Sign Out", link: "sign_out" },
        ]
      : [
          { label: "Log In", link: "/login" },
          { label: "Get Started", link: "/signup" },
        ]),
  ];

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 w-full z-50 transition-all duration-300 safe-top safe-x ${
        scrolled
          ? "bg-white/90 backdrop-blur-xl border-b border-black/5 shadow-[0_8px_30px_rgba(15,41,52,0.06)]"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-[1fr_auto] lg:grid-cols-[1fr_auto_1fr] items-center h-16">
          <a
            href={user ? dashboardLink : "/"}
            id="header-logo-btn"
            onClick={(e) => {
              e.preventDefault();
              navigate(user ? dashboardLink : "/");
            }}
            className="justify-self-start flex items-center z-50"
            aria-label="HIDI home"
          >
            <HidiLogo size="md" className="transition-opacity hover:opacity-80" />
          </a>

          <nav className="hidden lg:flex items-center gap-1 rounded-full bg-white/70 px-1.5 py-1 ring-1 ring-black/5 backdrop-blur-md">
            {NAV_LINKS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                id={`nav-link-${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  goTo(item.href);
                }}
                className="px-3.5 py-1.5 rounded-full text-[13px] font-medium text-[var(--hidi-slate)]/70 hover:text-[var(--hidi-slate)] hover:bg-black/[0.04] transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden lg:flex justify-self-end items-center gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  id="header-dashboard-btn"
                  onClick={() => navigate(dashboardLink)}
                  className="px-3.5 py-2 text-[13px] font-medium text-[var(--hidi-slate)]/70 hover:text-[var(--hidi-slate)] transition-colors cursor-pointer"
                >
                  {dashboardLabel}
                </button>
                <button
                  type="button"
                  id="header-signout-btn"
                  onClick={() => signOut()}
                  className="bg-[var(--hidi-slate)] text-white px-4 py-2 rounded-full text-[13px] font-semibold hover:bg-[#107A65] transition-colors cursor-pointer"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  id="header-login-btn"
                  onClick={() => navigate("/login")}
                  className="px-3.5 py-2 text-[13px] font-medium text-[var(--hidi-slate)]/70 hover:text-[var(--hidi-slate)] transition-colors cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  id="header-get-started-btn"
                  onClick={() => navigate("/signup")}
                  className="bg-[var(--hidi-slate)] text-white px-4 py-2 rounded-full text-[13px] font-semibold hover:bg-[#107A65] transition-colors cursor-pointer"
                >
                  Get started
                </button>
              </>
            )}
          </div>

          <div className="lg:hidden justify-self-end flex items-center">
            <StaggeredMenu
              position="right"
              items={menuItems}
              socialItems={SOCIAL_ITEMS}
              displaySocials={true}
              displayItemNumbering={false}
              menuButtonColor="#0F2934"
              openMenuButtonColor="#FFFFFF"
              colors={["#107A65", "#0F2934", "#081C25"]}
              accentColor="#34D399"
              isFixed={true}
              onItemClick={(link) => {
                if (link === "sign_out") {
                  signOut();
                  return;
                }
                goTo(link);
              }}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
