import { Check } from "lucide-react";
import { motion } from "motion/react";
import { navigate } from "../App";

export function Pricing() {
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
            Pricing
          </motion.h2>
          <motion.h3 
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-3xl md:text-5xl font-extrabold text-[#0F2934] tracking-tight font-display"
          >
            Invest in your outcome.
          </motion.h3>
        </div>

        <div className="grid md:grid-cols-2 gap-10 lg:gap-16 max-w-6xl mx-auto lg:px-4 items-stretch">
          
          {/* Plus Plan (Free Tier) */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            whileHover={{ y: -5 }}
            className="flex flex-col p-10 lg:p-14 bg-white border border-gray-100 rounded-[2.5rem] shadow-[0_4px_30px_rgba(0,0,0,0.02)] transition-all duration-500 relative overflow-hidden"
          >
            <div className="mb-12">
              <p className="text-[10px] uppercase font-bold text-gray-400 tracking-[0.25em] mb-6">Level 01: The Observer</p>
              <h3 className="text-4xl lg:text-5xl font-extrabold text-[#0F2934] mb-4 font-display">$0 <span className="text-sm font-bold text-gray-400 uppercase tracking-widest ml-2">Starter</span></h3>
              <p className="text-sm lg:text-base text-gray-500 font-medium leading-relaxed max-w-xs">Perfect for exploratory monitoring of global intake streams.</p>
            </div>
            
            <ul className="space-y-5 mb-12 flex-1">
              {['Daily global intake newsletters', 'Public blueprint directory access', 'Marketplace news alerts'].map((feat, i) => (
                <li key={i} className="flex items-center gap-4 text-sm font-bold text-[#0F2934]/60">
                  <div className="w-5 h-5 rounded-full bg-gray-50 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 text-gray-400" />
                  </div>
                  {feat}
                </li>
              ))}
            </ul>

            <button 
              onClick={() => navigate("/signup?role=seeker&plan=starter")}
              className="w-full border-2 border-gray-900 text-gray-900 py-5 rounded-2xl font-bold text-xs uppercase tracking-[0.2em] hover:bg-gray-900 hover:text-white transition-all duration-300 pointer-events-auto cursor-pointer"
            >
              Start Free Account
            </button>
          </motion.div>

          {/* Premium Plan */}
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            whileHover={{ y: -5 }}
            className="flex flex-col p-10 lg:p-14 bg-gray-900 border-transparent rounded-[2.5rem] shadow-2xl shadow-emerald-900/20 transition-all duration-500 relative overflow-hidden group"
          >
            {/* Design accents */}
            <div className="absolute -top-20 -right-20 w-64 h-64 bg-emerald-500/10 rounded-full blur-[80px] pointer-events-none" />
            <div className="absolute top-0 right-0 bg-emerald-500 text-white text-[10px] font-bold px-12 py-2 rotate-45 translate-x-12 translate-y-6 uppercase tracking-widest">Recommended</div>
            
            <div className="mb-12 relative z-10">
              <p className="text-[10px] uppercase font-bold text-emerald-500 tracking-[0.25em] mb-6">Level 02: The Accelerator</p>
              <h3 className="text-4xl lg:text-5xl font-extrabold text-white mb-4 font-display">Premium <span className="text-sm font-bold text-emerald-500/60 block sm:inline sm:ml-2 uppercase tracking-widest italic">14-Day Free</span></h3>
              <p className="text-sm lg:text-base text-gray-400 font-medium leading-relaxed max-w-xs">Full tactical suite designed for aggressive placement timelines.</p>
            </div>

            <ul className="space-y-5 mb-12 flex-1 relative z-10">
              {[
                'Full access to placement blueprints',
                'Priority 1-on-1 screening sessions',
                'Unlimited verified CV clones',
                'Direct intake tracking dashboard',
                'Premium "Insider" community access'
              ].map((feat, i) => (
                <li key={i} className="flex items-center gap-4 text-sm font-bold text-white/80">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/10 flex items-center justify-center shrink-0 border border-emerald-500/20">
                    <Check className="w-3 h-3 text-emerald-500" />
                  </div>
                  {feat}
                </li>
              ))}
            </ul>
            
            <button 
              onClick={() => navigate("/signup?role=seeker&plan=premium")}
              className="w-full bg-emerald-500 text-white py-5 rounded-2xl font-bold text-xs uppercase tracking-[0.2em] shadow-xl shadow-emerald-500/20 hover:bg-emerald-400 hover:shadow-emerald-500/40 transition-all duration-300 transform active:scale-[0.98] cursor-pointer relative z-10"
            >
              Start Premium Trial
            </button>
          </motion.div>

        </div>
      </div>
    </section>
  );
}
