import { Check, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { navigate } from "../App";
import pricingData from "../pricing_tiers.json";

export function Pricing() {
  const tiers = Object.entries(pricingData.pricing_tiers).map(([key, value]) => ({
    id: key,
    ...value
  }));

  return (
    <section id="pricing" className="py-20 md:py-32 px-4 sm:px-6 lg:px-8 bg-gray-50 shrink-0 mt-auto">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <motion.h2 
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-xs md:text-sm font-medium uppercase tracking-[0.2em] text-[#107A65] mb-4"
          >
            Invest in Your Career
          </motion.h2>
          <motion.h3 
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-3xl md:text-5xl font-extrabold text-[#0F2934] tracking-tight font-display"
          >
            Flexible plans for serious outcomes.
          </motion.h3>
          <p className="text-sm text-gray-500 font-medium mt-4 max-w-lg mx-auto">
            Choose the specific tier that matches your current global job placement or consultation schedule.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 lg:gap-10 max-w-7xl mx-auto lg:px-4 items-stretch">
          {tiers.map((tier, index) => {
            const isFeatured = tier.id === "screening_session";
            const formattedPrice = (tier.price / 100).toLocaleString('en-US', {
              style: 'currency',
              currency: tier.currency,
              minimumFractionDigits: 0,
              maximumFractionDigits: 0
            });

            return (
              <motion.div 
                key={tier.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ y: -6 }}
                className={`flex flex-col p-8 lg:p-10 rounded-[2rem] transition-all duration-500 relative overflow-hidden ${
                  isFeatured 
                    ? "bg-gray-900 text-white shadow-2xl shadow-emerald-900/20 border-transparent scale-102 z-10" 
                    : "bg-white border border-gray-100 text-gray-900 shadow-[0_4px_30px_rgba(0,0,0,0.02)]"
                }`}
              >
                {/* Visual Accent for featured tier */}
                {isFeatured && (
                  <>
                    <div className="absolute -top-20 -right-20 w-64 h-64 bg-emerald-500/10 rounded-full blur-[80px] pointer-events-none" />
                    <div className="absolute top-0 right-0 bg-emerald-500 text-white text-[9px] font-bold px-10 py-1.5 rotate-45 translate-x-10 translate-y-5 uppercase tracking-widest flex items-center gap-1 justify-center">
                      <Sparkles className="w-2.5 h-2.5" /> Most Popular
                    </div>
                  </>
                )}

                <div className="mb-8">
                  <p className={`text-[10px] uppercase font-bold tracking-[0.25em] mb-4 ${
                    isFeatured ? "text-emerald-400" : "text-gray-400"
                  }`}>
                    {tier.id === "blueprint_unlock" ? "Level 01: Documents" : tier.id === "screening_session" ? "Level 02: 1-on-1 Help" : "Level 03: Complete Suite"}
                  </p>
                  <h4 className="text-xl font-bold tracking-tight mb-2 font-display">
                    {tier.name}
                  </h4>
                  <div className="flex items-baseline gap-2 mb-4">
                    <span className="text-3xl lg:text-4xl font-black font-display">
                      {formattedPrice}
                    </span>
                    <span className={`text-xs font-bold uppercase tracking-widest ${
                      isFeatured ? "text-gray-400" : "text-gray-400"
                    }`}>
                      {tier.currency}
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed font-medium ${
                    isFeatured ? "text-gray-300" : "text-gray-500"
                  }`}>
                    {tier.description}
                  </p>
                </div>

                <ul className="space-y-4 mb-8 flex-1">
                  {tier.features.map((feat, i) => (
                    <li key={i} className="flex items-start gap-3.5 text-xs font-bold leading-normal">
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border mt-0.5 ${
                        isFeatured 
                          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500" 
                          : "bg-gray-50 border-gray-100 text-gray-400"
                      }`}>
                        <Check className="w-3 h-3" />
                      </div>
                      <span className={isFeatured ? "text-white/80" : "text-gray-700"}>
                        {feat}
                      </span>
                    </li>
                  ))}
                </ul>

                <button 
                  onClick={() => navigate(`/signup?role=seeker&plan=${tier.id}`)}
                  className={`w-full py-4 rounded-xl font-bold text-[11px] uppercase tracking-[0.15em] transition-all duration-300 cursor-pointer ${
                    isFeatured 
                      ? "bg-emerald-500 text-white shadow-xl shadow-emerald-500/20 hover:bg-emerald-400 hover:shadow-emerald-500/40" 
                      : "border-2 border-gray-900 text-gray-900 hover:bg-gray-900 hover:text-white"
                  }`}
                >
                  Choose {tier.name}
                </button>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

