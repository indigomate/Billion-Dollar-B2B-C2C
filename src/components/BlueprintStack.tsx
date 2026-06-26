import React, { useState, useEffect } from 'react';
import ScrollStack, { ScrollStackItem } from './ui/ScrollStack';
import { motion } from 'motion/react';
import { CheckCircle2, ArrowRight, UserCheck, Map } from 'lucide-react';

const blueprints = [
  {
    company: "Deloitte UK",
    role: "Senior Auditor & Tax Specialist",
    salary: "£95k+ Base + Visa",
    outcome: "UK Visa in 4 weeks",
    tag: "ACCOUNTING",
    color: "bg-emerald-50 border-emerald-100",
    iconColor: "text-emerald-600",
  },
  {
    company: "DHL Logistics",
    role: "Global Supply Chain Director",
    salary: "€140k+ Package",
    outcome: "Relocated to Dublin",
    tag: "LOGISTICS",
    color: "bg-amber-50 border-amber-100",
    iconColor: "text-amber-600",
  },
  {
    company: "Clifford Chance LLP",
    role: "Senior Corporate Attorney (M&A)",
    salary: "$240k+ Base + Sponsor",
    outcome: "O-1A Visa Approved",
    tag: "LEGAL",
    color: "bg-indigo-50 border-indigo-100",
    iconColor: "text-indigo-600",
  },
  {
    company: "Maersk",
    role: "International Trade Compliance Counsel",
    salary: "$180k+ Package",
    outcome: "Transferred to US Head Office",
    tag: "LEGAL & LOGISTICS",
    color: "bg-blue-50 border-blue-100",
    iconColor: "text-blue-600",
  }
];

export function BlueprintStack() {
  const [stackConfig, setStackConfig] = useState({ 
    baseScale: 0.9, 
    itemScale: 0.05, 
    stackPosition: "15%",
    itemDistance: 50
  });

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 640) {
        setStackConfig({ 
          baseScale: 0.95, 
          itemScale: 0.02, 
          stackPosition: "10%",
          itemDistance: 30
        });
      } else {
        setStackConfig({ 
          baseScale: 0.9, 
          itemScale: 0.05, 
          stackPosition: "15%",
          itemDistance: 50
        });
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <section id="explore" className="bg-[#F8F9FA] py-20 sm:py-24 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-12 sm:mb-16 text-center lg:text-left">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <h2 className="text-3xl sm:text-5xl font-bold text-gray-900 mb-4 tracking-tight font-display">
            The Evidence Stack.
          </h2>
          <p className="text-base sm:text-lg text-gray-600 max-w-2xl font-medium">
            Peek into the actual blueprints used by our insiders to navigate global intake. 
            Real resumes, real screening simulations, real results.
          </p>
        </motion.div>
      </div>

      <div>
        <ScrollStack
          itemDistance={stackConfig.itemDistance}
          itemScale={stackConfig.itemScale}
          stackPosition={stackConfig.stackPosition}
          baseScale={stackConfig.baseScale}
          rotationAmount={-1}
          blurAmount={0.5}
          useWindowScroll={true}
        >
          {blueprints.map((bp, i) => (
            <ScrollStackItem key={i}>
              <div className="flex flex-col h-full">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${bp.color} ${bp.iconColor} mb-2 uppercase tracking-wider`}>
                      {bp.tag}
                    </span>
                    <h3 className="text-2xl md:text-3xl font-bold text-gray-900">{bp.company}</h3>
                    <p className="text-gray-500 font-medium">{bp.role}</p>
                  </div>
                  <div className="h-12 w-12 rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center">
                    <Map className={`h-6 w-6 ${bp.iconColor}`} />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-auto">
                  <div className="p-4 rounded-2xl bg-white border border-gray-100">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Package</p>
                    <p className="text-lg font-bold text-gray-900">{bp.salary}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white border border-gray-100">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Timeline</p>
                    <p className="text-lg font-bold text-gray-900">{bp.outcome}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white border border-gray-100">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Status</p>
                    <div className="flex items-center gap-2">
                      <UserCheck className="h-4 w-4 text-emerald-500" />
                      <span className="text-sm font-bold text-emerald-600">Insider Verified</span>
                    </div>
                  </div>
                </div>

                <div className="mt-8 flex justify-end">
                  <button className="inline-flex items-center gap-2 text-sm font-bold text-gray-900 hover:text-[#107A65] transition-colors group">
                    View Verified Blueprint <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>
            </ScrollStackItem>
          ))}
        </ScrollStack>
      </div>
    </section>
  );
}
