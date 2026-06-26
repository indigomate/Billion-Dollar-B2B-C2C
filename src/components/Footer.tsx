import React from "react";
import { navigate } from "../App";

export function Footer() {
  const handleLinkClick = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    navigate(path);
  };

  return (
    <footer className="bg-gray-50 border-t border-gray-200 pt-16 pb-8 px-4 sm:px-6 lg:px-8 shrink-0 w-full" id="hidi-platform-footer">
      <div className="max-w-7xl mx-auto">
        {/* Main Footer Content */}
        {/* Mobile: direction vertical, gap: 32px (gap-8 is 32px). Desktop: direction horizontal, distribution space-between. */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-16" id="footer-columns-container">
          
          {/* COLUMN 1: PRIVACY POLICY OVERVIEW */}
          <div className="space-y-4" id="footer-col-privacy">
            <h4 className="text-sm font-semibold text-gray-900 pb-1 border-b border-gray-200/60">
              Privacy & Data Masking
            </h4>
            <div className="flex flex-col gap-3" id="footer-privacy-links">
              <a 
                href="/privacy/anonymized-asset-protocol" 
                onClick={(e) => handleLinkClick(e, "/privacy/anonymized-asset-protocol")}
                className="text-[12px] font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-4 decoration-[#046A55]/30 transition-all duration-200 leading-relaxed block"
              >
                Anonymized Asset Protocol: Read how we scrub personal identifiable information (PII) from expert CV blueprints before marketplace listing.
              </a>
              <a 
                href="/privacy/enterprise-leak-guarantee" 
                onClick={(e) => handleLinkClick(e, "/privacy/enterprise-leak-guarantee")}
                className="text-[12px] font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-4 decoration-[#046A55]/30 transition-all duration-200 leading-relaxed block"
              >
                Enterprise Zero-Leak Guarantee: We ensure your current corporate employer is never alerted to your profile activity.
              </a>
              <a 
                href="/privacy/data-retention-limits" 
                onClick={(e) => handleLinkClick(e, "/privacy/data-retention-limits")}
                className="text-[12px] font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-4 decoration-[#046A55]/30 transition-all duration-200 leading-relaxed block"
              >
                Data Retention Limits: Your uploaded documents are encrypted end-to-end and can be deleted instantly at your request.
              </a>
            </div>
          </div>

          {/* COLUMN 2: TERMS OF SERVICE */}
          <div className="space-y-4" id="footer-col-terms">
            <h4 className="text-sm font-semibold text-gray-900 pb-1 border-b border-gray-200/60">
              Terms & Platform Agreement
            </h4>
            <div className="flex flex-col gap-3" id="footer-terms-links">
              <a 
                href="/terms/token-non-expiration" 
                onClick={(e) => handleLinkClick(e, "/terms/token-non-expiration")}
                className="text-[12px] font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-4 decoration-[#046A55]/30 transition-all duration-200 leading-relaxed block"
              >
                The Token Non-Expiration Guarantee: Purchased Seeker tokens never expire and roll over indefinitely until spent.
              </a>
              <a 
                href="/terms/escrow-release-rules" 
                onClick={(e) => handleLinkClick(e, "/terms/escrow-release-rules")}
                className="text-[12px] font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-4 decoration-[#046A55]/30 transition-all duration-200 leading-relaxed block"
              >
                Escrow Release Rules: Earner consultation fees are held securely in escrow and released only after milestone completion.
              </a>
              <a 
                href="/terms/marketplace-take-rate" 
                onClick={(e) => handleLinkClick(e, "/terms/marketplace-take-rate")}
                className="text-[12px] font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-4 decoration-[#046A55]/30 transition-all duration-200 leading-relaxed block"
              >
                Marketplace Take-Rate Agreement: Clear breakdown of the 15-20% HIDI platform split on independent expert vettings.
              </a>
            </div>
          </div>

          {/* COLUMN 3: HELP & SUPPORT */}
          <div className="space-y-4" id="footer-col-help">
            <h4 className="text-sm font-semibold text-gray-900 pb-1 border-b border-gray-200/60">
              Help & Escalation Center
            </h4>
            <div className="flex flex-col gap-3" id="footer-help-links">
              <a 
                href="/support/escrow-dispute-resolution" 
                onClick={(e) => handleLinkClick(e, "/support/escrow-dispute-resolution")}
                className="text-[12px] font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-4 decoration-[#046A55]/30 transition-all duration-200 leading-relaxed block"
              >
                Escrow Dispute Resolution: Did an expert miss a scheduled mock interview? Open an immediate ticket for a full token/cash refund.
              </a>
              <a 
                href="/support/guide-match-assistance" 
                onClick={(e) => handleLinkClick(e, "/support/guide-match-assistance")}
                className="text-[12px] font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-4 decoration-[#046A55]/30 transition-all duration-200 leading-relaxed block"
              >
                Guide Match Assistance: Can't find an insider matching your precise destination country track? Request a custom guide outreach.
              </a>
              <a 
                href="/support/knowledge-base" 
                onClick={(e) => handleLinkClick(e, "/support/knowledge-base")}
                className="text-[12px] font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-4 decoration-[#046A55]/30 transition-all duration-200 leading-relaxed block"
              >
                Knowledge Base: Quick documentation on setting up your Calendly webhook or pulling your Stripe Connect payout ledger.
              </a>
            </div>
          </div>

          {/* COLUMN 4: SYSTEM SECURITY */}
          <div className="space-y-4" id="footer-col-security">
            <h4 className="text-sm font-semibold text-gray-900 pb-1 border-b border-gray-200/60">
              Vetting & Security Integrity
            </h4>
            <div className="flex flex-col gap-3" id="footer-security-links">
              <a 
                href="/security/verified-insider-credentials" 
                onClick={(e) => handleLinkClick(e, "/security/verified-insider-credentials")}
                className="text-[12px] font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-4 decoration-[#046A55]/30 transition-all duration-200 leading-relaxed block"
              >
                Verified Insider Credentials: Our rigorous background gatekeep checks LinkedIn OAuth and enterprise email records.
              </a>
              <a 
                href="/security/stripe-connect-compliance" 
                onClick={(e) => handleLinkClick(e, "/security/stripe-connect-compliance")}
                className="text-[12px] font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-4 decoration-[#046A55]/30 transition-all duration-200 leading-relaxed block"
              >
                Stripe Connect Compliance: All billing, card processing, and bank payouts adhere to strict PCI-DSS Level 1 compliance standards.
              </a>
              <a 
                href="/security/accomplishment-loop-audit" 
                onClick={(e) => handleLinkClick(e, "/security/accomplishment-loop-audit")}
                className="text-[12px] font-medium text-gray-600 hover:text-gray-900 hover:underline underline-offset-4 decoration-[#046A55]/30 transition-all duration-200 leading-relaxed block"
              >
                The Accomplishment Loop Audit: Anti-fraud mechanisms preventing fake or manufactured reviews through verified seeker milestone tracking.
              </a>
            </div>
          </div>

        </div>

        {/* BOTTOM COPYRIGHT BAR */}
        <div className="pt-8 border-t border-gray-200 flex flex-col md:flex-row justify-between items-center gap-4 text-center md:text-left" id="footer-copyright-bar">
          <p className="text-xs text-gray-900/50 font-medium text-sm text-gray-900">
            © 2026 HIDI Platforms Inc. All global rights reserved.
          </p>
          <p className="text-xs text-gray-900/50 font-medium text-sm text-gray-900">
            Built for scalable, high-trust talent job placement.
          </p>
        </div>
      </div>
    </footer>
  );
}
