import React from "react";
import { navigate } from "../App";
import { HidiLogo } from "./ui/HidiLogo";

export function Footer() {
  const handleLinkClick = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    navigate(path);
  };

  return (
    <footer
      className="bg-[#0F2934] text-white pt-14 pb-8 px-4 sm:px-6 lg:px-8 shrink-0 w-full safe-bottom safe-x"
      id="hidi-platform-footer"
    >
      <div className="max-w-7xl mx-auto">
        <div className="mb-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <HidiLogo tone="dark" size="lg" />
            <p className="mt-3 text-sm text-white/60 max-w-md font-sans leading-relaxed">
              A career mentor marketplace: verified placement blueprints and peer-to-peer interview
              coaching from people who already got hired — paired with bar-licensed visa partners.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href="/blueprints"
              className="self-start px-5 py-2.5 rounded-xl border border-white/20 hover:border-white/40 text-white text-xs font-bold uppercase tracking-wider"
            >
              Blueprints
            </a>
            <a
              href="/guides"
              className="self-start px-5 py-2.5 rounded-xl border border-white/20 hover:border-white/40 text-white text-xs font-bold uppercase tracking-wider"
            >
              Guides
            </a>
            <a
              href="/blog"
              className="self-start px-5 py-2.5 rounded-xl border border-white/20 hover:border-white/40 text-white text-xs font-bold uppercase tracking-wider"
            >
              Blog
            </a>
            <a
              href="/jobs"
              className="self-start px-5 py-2.5 rounded-xl border border-white/20 hover:border-white/40 text-white text-xs font-bold uppercase tracking-wider"
            >
              Jobs
            </a>
            <a
              href="/signup"
              onClick={(e) => handleLinkClick(e, "/signup")}
              className="self-start sm:self-auto px-5 py-2.5 rounded-xl bg-[#107A65] hover:bg-[#0e6b58] text-white text-xs font-bold uppercase tracking-wider"
            >
              Create free account
            </a>
          </div>
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-12"
          id="footer-columns-container"
        >
          <div className="space-y-4" id="footer-col-privacy">
            <h4 className="text-sm font-semibold text-white/90 pb-1 border-b border-white/10 font-sans">
              Privacy & Data Masking
            </h4>
            <div className="flex flex-col gap-3" id="footer-privacy-links">
              <a
                href="/privacy/anonymized-asset-protocol"
                onClick={(e) => handleLinkClick(e, "/privacy/anonymized-asset-protocol")}
                className="text-[12px] font-medium text-white/55 hover:text-white hover:underline underline-offset-4 decoration-[#107A65]/50 transition-all duration-200 leading-relaxed block"
              >
                Anonymized Asset Protocol: how we scrub PII from expert CV blueprints before listing.
              </a>
              <a
                href="/privacy/enterprise-leak-guarantee"
                onClick={(e) => handleLinkClick(e, "/privacy/enterprise-leak-guarantee")}
                className="text-[12px] font-medium text-white/55 hover:text-white hover:underline underline-offset-4 decoration-[#107A65]/50 transition-all duration-200 leading-relaxed block"
              >
                Enterprise Zero-Leak Guarantee: your current employer is never alerted to profile
                activity.
              </a>
              <a
                href="/privacy/data-retention-limits"
                onClick={(e) => handleLinkClick(e, "/privacy/data-retention-limits")}
                className="text-[12px] font-medium text-white/55 hover:text-white hover:underline underline-offset-4 decoration-[#107A65]/50 transition-all duration-200 leading-relaxed block"
              >
                Data Retention Limits: encrypted documents you can delete on request.
              </a>
            </div>
          </div>

          <div className="space-y-4" id="footer-col-terms">
            <h4 className="text-sm font-semibold text-white/90 pb-1 border-b border-white/10 font-sans">
              Terms & Platform Agreement
            </h4>
            <div className="flex flex-col gap-3" id="footer-terms-links">
              <a
                href="/terms/token-non-expiration"
                onClick={(e) => handleLinkClick(e, "/terms/token-non-expiration")}
                className="text-[12px] font-medium text-white/55 hover:text-white hover:underline underline-offset-4 decoration-[#107A65]/50 transition-all duration-200 leading-relaxed block"
              >
                Token Non-Expiration: seeker tokens roll over until spent.
              </a>
              <a
                href="/terms/escrow-release-rules"
                onClick={(e) => handleLinkClick(e, "/terms/escrow-release-rules")}
                className="text-[12px] font-medium text-white/55 hover:text-white hover:underline underline-offset-4 decoration-[#107A65]/50 transition-all duration-200 leading-relaxed block"
              >
                Escrow Release Rules: fees release after milestone completion.
              </a>
              <a
                href="/terms/marketplace-take-rate"
                onClick={(e) => handleLinkClick(e, "/terms/marketplace-take-rate")}
                className="text-[12px] font-medium text-white/55 hover:text-white hover:underline underline-offset-4 decoration-[#107A65]/50 transition-all duration-200 leading-relaxed block"
              >
                Marketplace Take-Rate: clear 15–20% platform split on consultations.
              </a>
            </div>
          </div>

          <div className="space-y-4" id="footer-col-help">
            <h4 className="text-sm font-semibold text-white/90 pb-1 border-b border-white/10 font-sans">
              Help & Escalation
            </h4>
            <div className="flex flex-col gap-3" id="footer-help-links">
              <a
                href="/support/escrow-dispute-resolution"
                onClick={(e) => handleLinkClick(e, "/support/escrow-dispute-resolution")}
                className="text-[12px] font-medium text-white/55 hover:text-white hover:underline underline-offset-4 decoration-[#107A65]/50 transition-all duration-200 leading-relaxed block"
              >
                Escrow Dispute Resolution: missed sessions get full refund tickets.
              </a>
              <a
                href="/support/guide-match-assistance"
                onClick={(e) => handleLinkClick(e, "/support/guide-match-assistance")}
                className="text-[12px] font-medium text-white/55 hover:text-white hover:underline underline-offset-4 decoration-[#107A65]/50 transition-all duration-200 leading-relaxed block"
              >
                Guide Match Assistance: request a custom corridor outreach.
              </a>
              <a
                href="/support/knowledge-base"
                onClick={(e) => handleLinkClick(e, "/support/knowledge-base")}
                className="text-[12px] font-medium text-white/55 hover:text-white hover:underline underline-offset-4 decoration-[#107A65]/50 transition-all duration-200 leading-relaxed block"
              >
                Knowledge Base: scheduling, payouts, and product docs.
              </a>
            </div>
          </div>

          <div className="space-y-4" id="footer-col-security">
            <h4 className="text-sm font-semibold text-white/90 pb-1 border-b border-white/10 font-sans">
              Vetting & Security
            </h4>
            <div className="flex flex-col gap-3" id="footer-security-links">
              <a
                href="/security/verified-insider-credentials"
                onClick={(e) => handleLinkClick(e, "/security/verified-insider-credentials")}
                className="text-[12px] font-medium text-white/55 hover:text-white hover:underline underline-offset-4 decoration-[#107A65]/50 transition-all duration-200 leading-relaxed block"
              >
                Verified Insider Credentials: LinkedIn and employment checks.
              </a>
              <a
                href="/security/pci-compliance"
                onClick={(e) => handleLinkClick(e, "/security/pci-compliance")}
                className="text-[12px] font-medium text-white/55 hover:text-white hover:underline underline-offset-4 decoration-[#107A65]/50 transition-all duration-200 leading-relaxed block"
              >
                Secure Ledger Compliance: PCI-aligned billing and payouts.
              </a>
              <a
                href="/security/accomplishment-loop-audit"
                onClick={(e) => handleLinkClick(e, "/security/accomplishment-loop-audit")}
                className="text-[12px] font-medium text-white/55 hover:text-white hover:underline underline-offset-4 decoration-[#107A65]/50 transition-all duration-200 leading-relaxed block"
              >
                Accomplishment Loop Audit: anti-fraud milestone verification.
              </a>
            </div>
          </div>
        </div>

        <div
          className="pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-4 text-center md:text-left"
          id="footer-copyright-bar"
        >
          <p className="text-xs text-white/45 font-medium font-sans">
            © 2026 HIDI Platforms Inc. All rights reserved.
          </p>
          <p className="text-xs text-white/45 font-medium font-sans">
            Built for high-trust job placement corridors.
          </p>
        </div>
      </div>
    </footer>
  );
}
